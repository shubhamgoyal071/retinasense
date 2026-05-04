"""
train.py — Two-phase training for Dual EfficientNet DR Detection.

PHASE 1 (freeze_epochs): Backbone FROZEN → only classifier head trains.
  ⚡ ~3–4x faster per epoch | ~1–2M params trained vs ~10M
PHASE 2 (remaining epochs): Full fine-tuning with differential LRs.

Usage:
    python train.py                                    # default: 10 frozen + 30 full
    python train.py --freeze_epochs 5 --epochs 30     # custom split
    python train.py --epochs 2 --batch_size 4         # sanity check
"""

import os
import argparse
import time
import numpy as np
import torch
import torch.nn as nn
from torch.amp import GradScaler, autocast
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR
from tqdm import tqdm

from config import (
    BEST_MODEL_PATH, CHECKPOINT_DIR,
    NUM_CLASSES, EPOCHS, BATCH_SIZE, LEARNING_RATE,
    WEIGHT_DECAY, EARLY_STOP_PAT, USE_AMP,
    NUM_WORKERS, IMAGE_SIZE,
)
from dataset import get_dataloaders
from model import DualEfficientNet


# ─────────────────────────────────────────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────────────────────────────────────────

def compute_class_weights(train_df, num_classes, device):
    counts  = np.array([(train_df["label"] == c).sum() for c in range(num_classes)], dtype=np.float32)
    weights = 1.0 / counts
    weights = weights / weights.sum() * num_classes
    return torch.tensor(weights, dtype=torch.float32).to(device)


def count_trainable(model):
    return sum(p.numel() for p in model.parameters() if p.requires_grad)


# ─────────────────────────────────────────────────────────────────────────────
#  Train / Eval loops
# ─────────────────────────────────────────────────────────────────────────────

def train_one_epoch(model, loader, criterion, optimizer, scaler, device, use_amp):
    model.train()
    running_loss, correct, total = 0.0, 0, 0
    amp_device = "cuda" if device.type == "cuda" else "cpu"

    pbar = tqdm(loader, desc="  Train", leave=False, unit="batch")
    for img_a, img_b, labels in pbar:
        img_a  = img_a.to(device, non_blocking=True)
        img_b  = img_b.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)

        optimizer.zero_grad()
        with autocast(device_type=amp_device, enabled=use_amp):
            logits = model(img_a, img_b)
            loss   = criterion(logits, labels)

        scaler.scale(loss).backward()
        scaler.unscale_(optimizer)
        nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
        scaler.step(optimizer)
        scaler.update()

        running_loss += loss.item() * labels.size(0)
        preds         = logits.argmax(dim=1)
        correct      += (preds == labels).sum().item()
        total        += labels.size(0)
        pbar.set_postfix(loss=f"{loss.item():.4f}")

    return running_loss / total, correct / total


@torch.no_grad()
def evaluate(model, loader, criterion, device, use_amp):
    model.eval()
    running_loss, correct, total = 0.0, 0, 0
    all_preds, all_labels = [], []
    amp_device = "cuda" if device.type == "cuda" else "cpu"

    for img_a, img_b, labels in tqdm(loader, desc="  Val  ", leave=False, unit="batch"):
        img_a  = img_a.to(device, non_blocking=True)
        img_b  = img_b.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)

        with autocast(device_type=amp_device, enabled=use_amp):
            logits = model(img_a, img_b)
            loss   = criterion(logits, labels)

        running_loss += loss.item() * labels.size(0)
        preds         = logits.argmax(dim=1)
        correct      += (preds == labels).sum().item()
        total        += labels.size(0)
        all_preds.extend(preds.cpu().numpy())
        all_labels.extend(labels.cpu().numpy())

    return running_loss / total, correct / total, all_preds, all_labels


# ─────────────────────────────────────────────────────────────────────────────
#  Generic phase runner
# ─────────────────────────────────────────────────────────────────────────────

def run_phase(
    phase_name, model, train_loader, test_loader,
    criterion, optimizer, scheduler, scaler,
    device, use_amp, num_epochs, patience,
    best_val_acc, history, start_epoch=1,
):
    no_improve = 0

    for epoch in range(start_epoch, start_epoch + num_epochs):
        t0 = time.time()

        train_loss, train_acc = train_one_epoch(
            model, train_loader, criterion, optimizer, scaler, device, use_amp
        )
        val_loss, val_acc, _, _ = evaluate(
            model, test_loader, criterion, device, use_amp
        )
        scheduler.step()
        elapsed = time.time() - t0

        improved = val_acc > best_val_acc
        tag = "  *** BEST ***" if improved else ""

        print(
            f"Epoch [{epoch:3d}] [{phase_name:8s}] "
            f"| Train Loss: {train_loss:.4f}  Acc: {train_acc*100:.2f}% "
            f"| Val Loss: {val_loss:.4f}  Acc: {val_acc*100:.2f}% "
            f"| {elapsed:.0f}s"
            f"{tag}"
        )

        history["train_loss"].append(train_loss)
        history["train_acc"].append(train_acc)
        history["val_loss"].append(val_loss)
        history["val_acc"].append(val_acc)

        if improved:
            best_val_acc = val_acc
            no_improve   = 0
            torch.save({
                "epoch":           epoch,
                "model_state":     model.state_dict(),
                "optimizer_state": optimizer.state_dict(),
                "val_acc":         val_acc,
                "val_loss":        val_loss,
                "history":         history,
                "phase":           phase_name,
            }, BEST_MODEL_PATH)
            print(f"  ✔ Checkpoint saved → {BEST_MODEL_PATH}")
        else:
            no_improve += 1
            if no_improve >= patience:
                print(f"  [Early Stop] No improvement for {patience} epochs in {phase_name}.")
                break

    return best_val_acc, epoch


# ─────────────────────────────────────────────────────────────────────────────
#  Main
# ─────────────────────────────────────────────────────────────────────────────

def main(args):
    device = torch.device(
        "cuda" if torch.cuda.is_available() else
        "mps"  if torch.backends.mps.is_available() else "cpu"
    )
    print(f"[Train] Device: {device}")

    train_loader, test_loader, train_df, _ = get_dataloaders(
        image_size=args.image_size,
        batch_size=args.batch_size,
        num_workers=args.num_workers,
    )

    model         = DualEfficientNet(pretrained=True).to(device)
    class_weights = compute_class_weights(train_df, NUM_CLASSES, device)
    criterion     = nn.CrossEntropyLoss(weight=class_weights, label_smoothing=0.1)
    use_amp       = args.use_amp and torch.cuda.is_available()
    scaler        = GradScaler("cuda", enabled=use_amp)
    best_val_acc  = 0.0
    history       = {"train_loss": [], "train_acc": [], "val_loss": [], "val_acc": []}

    # ── PHASE 1 — Backbone FROZEN ─────────────────────────────────────────────
    freeze_epochs = min(args.freeze_epochs, args.epochs)
    print(f"\n{'='*65}")
    print(f"  PHASE 1 — Backbone FROZEN  (fast warm-up, {freeze_epochs} epochs)")
    print(f"  Batch: {args.batch_size}  |  Head LR: {args.lr * 5:.5f}")
    print(f"{'='*65}")
    model.freeze_backbone()
    print(f"  Trainable params: {count_trainable(model):,}  (classifier head only)\n")

    opt_p1 = AdamW(
        filter(lambda p: p.requires_grad, model.parameters()),
        lr=args.lr * 5,
        weight_decay=args.weight_decay,
    )
    sch_p1 = CosineAnnealingLR(opt_p1, T_max=freeze_epochs, eta_min=1e-5)

    best_val_acc, last_epoch = run_phase(
        "Frozen", model, train_loader, test_loader,
        criterion, opt_p1, sch_p1, scaler,
        device, use_amp,
        num_epochs=freeze_epochs,
        patience=max(3, args.patience // 3),
        best_val_acc=best_val_acc,
        history=history,
        start_epoch=1,
    )

    # ── PHASE 2 — Full Fine-Tuning ────────────────────────────────────────────
    remaining = args.epochs - freeze_epochs
    if remaining <= 0:
        print("\n[Train] No Phase 2 epochs remaining (increase --epochs).")
    else:
        print(f"\n{'='*65}")
        print(f"  PHASE 2 — Full Fine-Tuning  ({remaining} epochs)")
        print(f"  Backbone LR: {args.lr:.6f}  |  Head LR: {args.lr * 5:.5f}")
        print(f"{'='*65}")
        model.unfreeze_backbone()
        print(f"  Trainable params: {count_trainable(model):,}  (all layers)\n")

        opt_p2 = AdamW(
            [
                {"params": model.branch_a.parameters(),   "lr": args.lr},
                {"params": model.branch_b.parameters(),   "lr": args.lr},
                {"params": model.classifier.parameters(), "lr": args.lr * 5},
            ],
            weight_decay=args.weight_decay,
        )
        sch_p2 = CosineAnnealingLR(opt_p2, T_max=remaining, eta_min=1e-7)

        best_val_acc, _ = run_phase(
            "FineTune", model, train_loader, test_loader,
            criterion, opt_p2, sch_p2, scaler,
            device, use_amp,
            num_epochs=remaining,
            patience=args.patience,
            best_val_acc=best_val_acc,
            history=history,
            start_epoch=last_epoch + 1,
        )

    print(f"\n[Train] Done! Best val accuracy: {best_val_acc*100:.2f}%")
    print(f"[Train] Best model → {BEST_MODEL_PATH}")


# ─────────────────────────────────────────────────────────────────────────────
#  CLI
# ─────────────────────────────────────────────────────────────────────────────

def parse_args():
    p = argparse.ArgumentParser(description="Train Dual EfficientNet — DR Detection")
    p.add_argument("--epochs",        type=int,   default=EPOCHS,         help="Total epochs (phase1 + phase2)")
    p.add_argument("--freeze_epochs", type=int,   default=5,              help="Epochs with frozen backbone (Phase 1)")
    p.add_argument("--batch_size",    type=int,   default=BATCH_SIZE,     help="Batch size")
    p.add_argument("--lr",            type=float, default=LEARNING_RATE,  help="Base LR (backbone in Phase 2)")
    p.add_argument("--weight_decay",  type=float, default=WEIGHT_DECAY,   help="AdamW weight decay")
    p.add_argument("--patience",      type=int,   default=EARLY_STOP_PAT, help="Early stop patience (Phase 2)")
    p.add_argument("--image_size",    type=int,   default=IMAGE_SIZE,     help="Input image size")
    p.add_argument("--num_workers",   type=int,   default=NUM_WORKERS,    help="DataLoader workers")
    p.add_argument("--use_amp",       type=bool,  default=USE_AMP,        help="Mixed precision (CUDA only)")
    return p.parse_args()


if __name__ == "__main__":
    main(parse_args())
