"""
predict.py — Single image inference for Diabetic Retinopathy Detection.

Usage:
    python predict.py --image path/to/eye_scan.png
    python predict.py --image colored_images/Mild/0024cdab0c1e.png
"""

import argparse
import sys
import os
import numpy as np
from PIL import Image
import torch
from torch.amp import autocast

from config import (
    BEST_MODEL_PATH, NUM_CLASSES, IMAGE_SIZE,
    LABEL_TO_NAME, USE_AMP,
)
from dataset import val_transform
from model import DualEfficientNet


def load_model(device):
    if not os.path.exists(BEST_MODEL_PATH):
        print(f"[Error] Model checkpoint not found at: {BEST_MODEL_PATH}")
        print("        Please run train.py first.")
        sys.exit(1)

    checkpoint = torch.load(BEST_MODEL_PATH, map_location=device)
    model = DualEfficientNet(pretrained=False).to(device)
    model.load_state_dict(checkpoint["model_state"])
    model.eval()
    print(f"[Predict] Loaded model from epoch {checkpoint.get('epoch','?')} "
          f"(val acc: {checkpoint.get('val_acc', 0)*100:.2f}%)\n")
    return model


@torch.no_grad()
def predict_image(image_path: str, model, device):
    if not os.path.exists(image_path):
        print(f"[Error] Image not found: {image_path}")
        sys.exit(1)

    image     = np.array(Image.open(image_path).convert("RGB"))
    transform = val_transform(IMAGE_SIZE)
    tensor    = transform(image=image)["image"].unsqueeze(0).to(device)
    amp_device = "cuda" if device.type == "cuda" else "cpu"

    with autocast(device_type=amp_device, enabled=USE_AMP and torch.cuda.is_available()):
        logits = model(tensor, tensor)

    probs      = torch.softmax(logits, dim=1).cpu().numpy()[0]
    pred_label = int(probs.argmax())
    confidence = float(probs[pred_label]) * 100.0
    return pred_label, confidence, probs


def display_result(image_path, pred_label, confidence, probs):
    short_names = ["No DR", "Mild", "Moderate", "Severe", "Prolif."]

    print("─" * 55)
    print(f"  Image      : {os.path.basename(image_path)}")
    print(f"  Prediction : {LABEL_TO_NAME[pred_label]}")
    print(f"  Confidence : {confidence:.1f}%")
    print("─" * 55)
    print("  Class Probabilities:")
    for i, (name, prob) in enumerate(zip(short_names, probs)):
        bar    = "█" * int(prob * 30)
        marker = " ◀" if i == pred_label else ""
        print(f"    Class {i} ({name:10s}) : {prob*100:5.1f}%  {bar}{marker}")
    print("─" * 55)

    msgs = {
        0: "✅ No DR detected. Eye appears healthy.",
        1: "⚠️  Mild DR — Early changes. Monitor closely.",
        2: "⚠️  Moderate DR — Significant changes. Consult a specialist.",
        3: "🔴  Severe DR — High risk. Immediate medical attention recommended.",
        4: "🔴  Proliferative DR — Advanced stage. Urgent treatment required.",
    }
    print(f"  {msgs[pred_label]}")
    print("─" * 55)


def main():
    parser = argparse.ArgumentParser(description="DR Detection — Single Image Inference")
    parser.add_argument("--image", type=str, required=True, help="Path to retinal fundus image")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else
                          "mps"  if torch.backends.mps.is_available() else "cpu")
    model = load_model(device)
    pred_label, confidence, probs = predict_image(args.image, model, device)
    display_result(args.image, pred_label, confidence, probs)


if __name__ == "__main__":
    main()
