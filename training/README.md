# Training Module — Diabetic Retinopathy Detection

This folder contains all the ML training code for the Dual EfficientNet model.

## Files
| File | Purpose |
|---|---|
| `config.py` | All hyperparameters and paths |
| `model.py` | Dual EfficientNet architecture |
| `dataset.py` | Data loading, augmentation, DataLoaders |
| `train.py` | Two-phase training script |
| `evaluate.py` | Test set evaluation + confusion matrix |
| `predict.py` | Single image inference |
| `colab_train.py` | All-in-one Google Colab notebook |

## Setup

1. Place your dataset in this folder:
```
training/
├── colored_images/
│   ├── No_DR/
│   ├── Mild/
│   ├── Moderate/
│   ├── Severe/
│   └── Proliferate_DR/
└── train.csv
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

## Usage

```bash
# Train (Mac MPS — B0, 224px)
python train.py

# Train with custom settings
python train.py --epochs 40 --freeze_epochs 5 --batch_size 8

# Quick sanity check (2 epochs)
python train.py --epochs 2 --freeze_epochs 1

# Evaluate on test set
python evaluate.py

# Predict single image
python predict.py --image colored_images/Mild/0024cdab0c1e.png
```

## Switching to GPU (Colab / Kaggle)

Edit `config.py`:
```python
MODEL_NAME = "tf_efficientnet_b4_ns"   # B4 instead of B0
IMAGE_SIZE = 380                         # native B4 resolution
BATCH_SIZE = 32                          # larger batch for GPU
```

Or use `colab_train.py` directly on Google Colab (already GPU-configured).
