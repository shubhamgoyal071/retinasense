"""
ml/inference.py — Load the trained Dual EfficientNet model and run predictions.

The model architecture mirrors archive (3)/model.py exactly.
"""

import os
import io
import numpy as np
from PIL import Image
import torch
import torch.nn as nn
import timm
import albumentations as A
from albumentations.pytorch import ToTensorV2

# ── Config ────────────────────────────────────────────────────
MODEL_CHECKPOINT = os.getenv(
    "MODEL_CHECKPOINT_PATH",
    "/Users/shubhamgoyal/Downloads/archive (3)/checkpoints/best_model.pth",
)
IMAGE_SIZE  = 224
NUM_CLASSES = 5
DEVICE      = torch.device("mps" if torch.backends.mps.is_available() else
                            "cuda" if torch.cuda.is_available() else "cpu")

DR_LABELS = {
    0: "No Diabetic Retinopathy",
    1: "Mild Diabetic Retinopathy",
    2: "Moderate Diabetic Retinopathy",
    3: "Severe Diabetic Retinopathy",
    4: "Proliferative Diabetic Retinopathy",
}

DR_DESCRIPTIONS = {
    0: "No signs of diabetic retinopathy detected. Your eye appears healthy.",
    1: "Mild DR detected. Early changes are present. Regular monitoring is advised.",
    2: "Moderate DR detected. Significant changes visible. Consult a specialist soon.",
    3: "Severe DR detected. High risk of vision loss. Immediate medical attention recommended.",
    4: "Proliferative DR detected. Advanced stage. Urgent treatment is required.",
}


# ── Model Architecture (matches archive (3)/model.py) ─────────

class DualEfficientNet(nn.Module):
    def __init__(self, model_name: str = "efficientnet_b0",
                 num_classes: int = NUM_CLASSES):
        super().__init__()
        self.branch_a = timm.create_model(model_name, pretrained=False,
                                           num_classes=0, global_pool="avg")
        self.branch_b = timm.create_model(model_name, pretrained=False,
                                           num_classes=0, global_pool="avg")
        feat_dim = self.branch_a.num_features
        self.classifier = nn.Sequential(
            nn.Dropout(p=0.5),
            nn.Linear(feat_dim * 2, 512),
            nn.GELU(),
            nn.BatchNorm1d(512),
            nn.Dropout(p=0.4),
            nn.Linear(512, num_classes),
        )

    def forward(self, img_a, img_b):
        feat_a = self.branch_a(img_a)
        feat_b = self.branch_b(img_b)
        return self.classifier(torch.cat([feat_a, feat_b], dim=1))


# ── Singleton model loader ────────────────────────────────────

_model: DualEfficientNet = None


def get_model() -> DualEfficientNet:
    global _model
    if _model is None:
        _model = DualEfficientNet().to(DEVICE)
        if os.path.exists(MODEL_CHECKPOINT):
            ckpt = torch.load(MODEL_CHECKPOINT, map_location=DEVICE)
            _model.load_state_dict(ckpt["model_state"])
            print(f"[ML] Model loaded from {MODEL_CHECKPOINT}")
            print(f"[ML] Checkpoint epoch: {ckpt.get('epoch','?')} | "
                  f"Val acc: {ckpt.get('val_acc', 0)*100:.2f}%")
        else:
            print(f"[ML] WARNING: Checkpoint not found at {MODEL_CHECKPOINT}. "
                  "Using random weights. Train the model first.")
        _model.eval()
    return _model


# ── Preprocessing ─────────────────────────────────────────────

def preprocess(image_bytes: bytes) -> torch.Tensor:
    image = np.array(Image.open(io.BytesIO(image_bytes)).convert("RGB"))
    transform = A.Compose([
        A.Resize(IMAGE_SIZE, IMAGE_SIZE),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])
    tensor = transform(image=image)["image"].unsqueeze(0)  # [1, 3, H, W]
    return tensor.to(DEVICE)


# ── Inference ─────────────────────────────────────────────────

@torch.no_grad()
def predict(image_bytes: bytes) -> dict:
    """
    Args:
        image_bytes: raw bytes of the uploaded retinal image
    Returns:
        {stage, label, confidence, description, probabilities}
    """
    model  = get_model()
    tensor = preprocess(image_bytes)

    logits = model(tensor, tensor)
    probs  = torch.softmax(logits, dim=1).cpu().numpy()[0]
    stage  = int(probs.argmax())
    conf   = float(probs[stage]) * 100.0

    return {
        "stage":        stage,
        "label":        DR_LABELS[stage],
        "confidence":   round(conf, 2),
        "description":  DR_DESCRIPTIONS[stage],
        "probabilities": {
            DR_LABELS[i]: round(float(p) * 100, 2)
            for i, p in enumerate(probs)
        },
    }
