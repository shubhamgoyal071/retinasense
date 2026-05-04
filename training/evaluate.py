"""
evaluate.py — Evaluate the best trained Dual EfficientNet on the test split.

Usage:
    python evaluate.py
"""

import numpy as np
import torch
from torch.amp import autocast
from tqdm import tqdm
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import (
    classification_report, confusion_matrix,
    accuracy_score, f1_score,
)

from config import (
    BEST_MODEL_PATH, NUM_CLASSES, IMAGE_SIZE,
    BATCH_SIZE, NUM_WORKERS, BASE_DIR,
    LABEL_TO_NAME, USE_AMP,
)
from dataset import get_dataloaders
from model import DualEfficientNet

import os


@torch.no_grad()
def run_inference(model, loader, device, use_amp):
    model.eval()
    all_preds, all_labels, all_probs = [], [], []

    for img_a, img_b, labels in tqdm(loader, desc="Evaluating", unit="batch"):
        img_a  = img_a.to(device, non_blocking=True)
        img_b  = img_b.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)
        amp_device = "cuda" if device.type == "cuda" else "cpu"

        with autocast(device_type=amp_device, enabled=use_amp):
            logits = model(img_a, img_b)

        probs = torch.softmax(logits, dim=1)
        preds = probs.argmax(dim=1)

        all_preds.extend(preds.cpu().numpy())
        all_labels.extend(labels.cpu().numpy())
        all_probs.extend(probs.cpu().numpy())

    return np.array(all_preds), np.array(all_labels), np.array(all_probs)


def plot_confusion_matrix(y_true, y_pred, class_names, save_path):
    cm      = confusion_matrix(y_true, y_pred)
    cm_norm = cm.astype(float) / cm.sum(axis=1, keepdims=True)

    fig, axes = plt.subplots(1, 2, figsize=(16, 6))
    for ax, data, fmt, title in zip(
        axes, [cm, cm_norm], ["d", ".2f"],
        ["Confusion Matrix (counts)", "Confusion Matrix (normalised)"],
    ):
        sns.heatmap(data, annot=True, fmt=fmt, cmap="Blues",
                    xticklabels=class_names, yticklabels=class_names,
                    ax=ax, linewidths=0.5)
        ax.set_title(title, fontsize=13, fontweight="bold")
        ax.set_xlabel("Predicted", fontsize=11)
        ax.set_ylabel("True",      fontsize=11)
        ax.tick_params(axis="x", rotation=30)

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches="tight")
    print(f"[Evaluate] Confusion matrix saved → {save_path}")


def main():
    device = torch.device("cuda" if torch.cuda.is_available() else
                          "mps"  if torch.backends.mps.is_available() else "cpu")
    print(f"[Evaluate] Device: {device}")

    _, test_loader, _, _ = get_dataloaders(
        image_size=IMAGE_SIZE, batch_size=BATCH_SIZE, num_workers=NUM_WORKERS,
    )

    print(f"[Evaluate] Loading checkpoint from: {BEST_MODEL_PATH}")
    checkpoint = torch.load(BEST_MODEL_PATH, map_location=device)
    model = DualEfficientNet(pretrained=False).to(device)
    model.load_state_dict(checkpoint["model_state"])
    print(f"[Evaluate] Loaded epoch {checkpoint.get('epoch','?')} "
          f"(val acc: {checkpoint.get('val_acc', 0)*100:.2f}%)")

    preds, labels, probs = run_inference(model, test_loader, device, USE_AMP)

    acc         = accuracy_score(labels, preds)
    macro_f1    = f1_score(labels, preds, average="macro",    zero_division=0)
    weighted_f1 = f1_score(labels, preds, average="weighted", zero_division=0)
    class_names = ["No DR", "Mild", "Moderate", "Severe", "Proliferative"]

    print(f"\n{'='*65}")
    print(f"  EVALUATION RESULTS ON TEST SET ({len(labels)} samples)")
    print(f"{'='*65}")
    print(f"  Overall Accuracy : {acc*100:.2f}%")
    print(f"  Macro F1         : {macro_f1:.4f}")
    print(f"  Weighted F1      : {weighted_f1:.4f}")
    print(f"{'='*65}\n")
    print(classification_report(labels, preds, target_names=class_names, zero_division=0))

    cm_path = os.path.join(BASE_DIR, "confusion_matrix.png")
    plot_confusion_matrix(labels, preds, class_names, cm_path)

    print("\n[Per-class Average Confidence]")
    for c in range(NUM_CLASSES):
        mask = (labels == c)
        if mask.sum() > 0:
            avg_conf = probs[mask, c].mean() * 100
            print(f"  Class {c} ({class_names[c]:15s}): {avg_conf:.1f}%")


if __name__ == "__main__":
    main()
