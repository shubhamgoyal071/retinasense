"""
model.py — Dual EfficientNet-B4 architecture for Diabetic Retinopathy classification.

Architecture:
    Branch A: EfficientNet-B4 (pretrained) → Global Average Pool → 1792-d feature
    Branch B: EfficientNet-B4 (pretrained) → Global Average Pool → 1792-d feature
                        ↓                                     ↓
                   ──────────── Concat [3584-d] ────────────
                                      ↓
                         Dropout(0.4) → FC(512) → GELU → BN
                                      ↓
                         Dropout(0.3) → FC(5) → logits
"""

import torch
import torch.nn as nn
import timm

from config import (
    MODEL_NAME, PRETRAINED, SHARED_WEIGHTS,
    DROPOUT_1, DROPOUT_2, HIDDEN_DIM, NUM_CLASSES,
)


class DualEfficientNet(nn.Module):
    """
    Two-branch EfficientNet that processes an image through two different
    augmentation views and fuses the feature representations before classification.

    Args:
        model_name   : timm model identifier (default: efficientnet_b0 for MPS)
        num_classes  : number of output classes (default: 5)
        pretrained   : load ImageNet pretrained weights (default: True)
        shared       : share weights between the two branches (default: False)
    """

    def __init__(
        self,
        model_name: str  = MODEL_NAME,
        num_classes: int = NUM_CLASSES,
        pretrained: bool = PRETRAINED,
        shared: bool     = SHARED_WEIGHTS,
    ):
        super().__init__()
        self.shared = shared

        # ── Branch A ───────────────────────────────────────────────────────────
        self.branch_a = timm.create_model(
            model_name,
            pretrained=pretrained,
            num_classes=0,       # remove classifier head → raw features
            global_pool="avg",
        )
        feature_dim = self.branch_a.num_features   # 1280 for B0, 1792 for B4

        # ── Branch B ───────────────────────────────────────────────────────────
        if shared:
            self.branch_b = self.branch_a
        else:
            self.branch_b = timm.create_model(
                model_name,
                pretrained=pretrained,
                num_classes=0,
                global_pool="avg",
            )

        # ── Fusion Classifier ──────────────────────────────────────────────────
        fused_dim = feature_dim * 2

        self.classifier = nn.Sequential(
            nn.Dropout(p=DROPOUT_1),
            nn.Linear(fused_dim, HIDDEN_DIM),
            nn.GELU(),
            nn.BatchNorm1d(HIDDEN_DIM),
            nn.Dropout(p=DROPOUT_2),
            nn.Linear(HIDDEN_DIM, num_classes),
        )

        self._init_weights()

    def _init_weights(self):
        for m in self.classifier.modules():
            if isinstance(m, nn.Linear):
                nn.init.kaiming_normal_(m.weight, nonlinearity="relu")
                if m.bias is not None:
                    nn.init.zeros_(m.bias)
            elif isinstance(m, nn.BatchNorm1d):
                nn.init.ones_(m.weight)
                nn.init.zeros_(m.bias)

    def freeze_backbone(self):
        """Freeze both EfficientNet branches — only the classifier head trains."""
        for param in self.branch_a.parameters():
            param.requires_grad = False
        for param in self.branch_b.parameters():
            param.requires_grad = False
        print("[Model] Backbones FROZEN — training classifier head only.")

    def unfreeze_backbone(self):
        """Unfreeze all parameters for full fine-tuning."""
        for param in self.branch_a.parameters():
            param.requires_grad = True
        for param in self.branch_b.parameters():
            param.requires_grad = True
        print("[Model] Backbones UNFROZEN — full fine-tuning enabled.")

    def forward(self, img_a: torch.Tensor, img_b: torch.Tensor) -> torch.Tensor:
        feat_a = self.branch_a(img_a)
        feat_b = self.branch_b(img_b)
        fused  = torch.cat([feat_a, feat_b], dim=1)
        logits = self.classifier(fused)
        return logits


# ── Quick sanity check ────────────────────────────────────────────────────────
if __name__ == "__main__":
    model = DualEfficientNet(pretrained=False)
    batch = torch.randn(2, 3, 224, 224)
    out = model(batch, batch)
    print(f"[Model] Output shape: {out.shape}")   # expect [2, 5]
    total_params = sum(p.numel() for p in model.parameters())
    trainable    = sum(p.numel() for p in model.parameters() if p.requires_grad)
    print(f"[Model] Total params:     {total_params:,}")
    print(f"[Model] Trainable params: {trainable:,}")
