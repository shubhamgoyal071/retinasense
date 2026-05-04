"""
config.py — Central configuration for Diabetic Retinopathy Detection
"""

import os

# ─────────────────────────────────────────────
#  Paths
# ─────────────────────────────────────────────
BASE_DIR       = os.path.dirname(os.path.abspath(__file__))

# ── New Kaggle dataset (EyePACS + APTOS + Messidor, pre-split)
KAGGLE_ROOT    = "/Users/shubhamgoyal/Desktop/retinasense/kaggle_dataset/augmented_resized_V2"
TRAIN_DIR      = os.path.join(KAGGLE_ROOT, "train")
VAL_DIR        = os.path.join(KAGGLE_ROOT, "val")
TEST_DIR       = os.path.join(KAGGLE_ROOT, "test")

# Keep these for backward-compat with other modules that import them
DATA_DIR       = KAGGLE_ROOT
CSV_PATH       = None   # Not used — dataset loaded via ImageFolder

CHECKPOINT_DIR = os.path.join(BASE_DIR, "checkpoints")
os.makedirs(CHECKPOINT_DIR, exist_ok=True)

BEST_MODEL_PATH = os.path.join(CHECKPOINT_DIR, "best_model.pth")

# ─────────────────────────────────────────────
#  Dataset
# ─────────────────────────────────────────────
# Maps diagnosis code (0–4) → folder name inside the dataset split dirs
# New Kaggle dataset uses numeric folders: 0, 1, 2, 3, 4
LABEL_TO_FOLDER = {
    0: "0",
    1: "1",
    2: "2",
    3: "3",
    4: "4",
}

# Human-readable stage names for output
LABEL_TO_NAME = {
    0: "No Diabetic Retinopathy (Normal)",
    1: "Mild Diabetic Retinopathy (Stage 1)",
    2: "Moderate Diabetic Retinopathy (Stage 2)",
    3: "Severe Diabetic Retinopathy (Stage 3)",
    4: "Proliferative Diabetic Retinopathy (Stage 4)",
}

NUM_CLASSES  = 5
TEST_SIZE    = 0.20        # 80/20 split
RANDOM_SEED  = 42

# ─────────────────────────────────────────────
#  Model
# ─────────────────────────────────────────────
# B0 = fast on MPS (~2 min/epoch). Switch to tf_efficientnet_b4_ns on a CUDA GPU.
MODEL_NAME       = "efficientnet_b3"   # B3 → stronger, better accuracy on large dataset
PRETRAINED       = True
SHARED_WEIGHTS   = False
DROPOUT_1        = 0.5
DROPOUT_2        = 0.4
HIDDEN_DIM       = 512
# 300 is the native resolution for EfficientNet-B3
IMAGE_SIZE       = 300

# ─────────────────────────────────────────────
#  Training
# ─────────────────────────────────────────────
EPOCHS          = 20
BATCH_SIZE      = 32            # M3 Pro can handle 32 comfortably at 300px
LEARNING_RATE   = 3e-5
WEIGHT_DECAY    = 1e-4
LR_T_MAX        = 18            # Matches Phase 2 (20 - 2 freeze epochs)
EARLY_STOP_PAT  = 6
NUM_WORKERS     = 0
PIN_MEMORY      = False
USE_AMP         = True

# ─────────────────────────────────────────────
#  Augmentation strengths (for dual branches)
# ─────────────────────────────────────────────
# Branch A → lighter augmentation
# Branch B → heavier augmentation
BRANCH_A_PROB = 0.5
BRANCH_B_PROB = 0.8
