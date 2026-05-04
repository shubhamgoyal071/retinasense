"""ml/gradcam.py — Grad-CAM heatmap generation for model explainability."""

import io
import numpy as np
from PIL import Image
import torch
import torch.nn.functional as F
import cv2

from ml.inference import get_model, preprocess, DEVICE, IMAGE_SIZE


def generate_gradcam(image_bytes: bytes, target_class: int = None) -> bytes:
    """
    Generates a Grad-CAM heatmap overlay on the input retinal image.

    Args:
        image_bytes : raw bytes of the uploaded image
        target_class: DR stage to explain (default: predicted class)
    Returns:
        PNG bytes of the heatmap overlay image
    """
    model  = get_model()
    tensor = preprocess(image_bytes)

    # ── Hook into branch_a's last convolutional block ─────────
    activations, gradients = [], []

    def forward_hook(module, inp, out):
        activations.append(out.detach())

    def backward_hook(module, grad_in, grad_out):
        gradients.append(grad_out[0].detach())

    # EfficientNet last block: model.branch_a.blocks[-1]
    target_layer = model.branch_a.blocks[-1]
    fh = target_layer.register_forward_hook(forward_hook)
    bh = target_layer.register_full_backward_hook(backward_hook)

    # Forward pass (with grad)
    model.eval()
    tensor.requires_grad_(True)
    logits = model(tensor, tensor)

    if target_class is None:
        target_class = int(logits.argmax(dim=1).item())

    # Backward pass for target class
    model.zero_grad()
    logits[0, target_class].backward()

    fh.remove()
    bh.remove()

    # ── Compute heatmap ───────────────────────────────────────
    act  = activations[0].squeeze(0)    # [C, H, W]
    grad = gradients[0].squeeze(0)      # [C, H, W]

    weights = grad.mean(dim=(1, 2))     # [C]
    cam     = (weights[:, None, None] * act).sum(dim=0)   # [H, W]
    cam     = F.relu(cam)
    cam     = cam - cam.min()
    cam     = cam / (cam.max() + 1e-8)
    cam_np  = cam.cpu().numpy()

    # ── Overlay on original image ─────────────────────────────
    original = np.array(Image.open(io.BytesIO(image_bytes)).convert("RGB"))
    h, w     = original.shape[:2]

    heatmap  = cv2.resize(cam_np, (w, h))
    heatmap  = np.uint8(255 * heatmap)
    heatmap  = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)
    heatmap  = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)

    overlay  = (0.55 * original + 0.45 * heatmap).astype(np.uint8)

    # ── Return as PNG bytes ───────────────────────────────────
    buf = io.BytesIO()
    Image.fromarray(overlay).save(buf, format="PNG")
    buf.seek(0)
    return buf.read()
