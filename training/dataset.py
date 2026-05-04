"""
dataset.py — Data loading and dual-branch augmentation
for Diabetic Retinopathy Detection.

Uses the pre-split Kaggle dataset (EyePACS + APTOS + Messidor):
  kaggle_dataset/augmented_resized_V2/train/0..4/
  kaggle_dataset/augmented_resized_V2/val/0..4/
  kaggle_dataset/augmented_resized_V2/test/0..4/
"""

import os
import pandas as pd
import numpy as np
from PIL import Image

import torch
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
import albumentations as A
from albumentations.pytorch import ToTensorV2
from collections import Counter

from config import (
    TRAIN_DIR, VAL_DIR, TEST_DIR, LABEL_TO_FOLDER, NUM_CLASSES,
    IMAGE_SIZE, BATCH_SIZE, NUM_WORKERS, PIN_MEMORY,
    BRANCH_A_PROB, BRANCH_B_PROB,
)


# ─────────────────────────────────────────────────────────────────────────────
#  Build full image paths by scanning the folder structure
# ─────────────────────────────────────────────────────────────────────────────

def build_dataframe_from_dir(split_dir: str) -> pd.DataFrame:
    """Scan a split directory (train/val/test) and return a DataFrame."""
    rows = []
    for label_int, folder_name in LABEL_TO_FOLDER.items():
        class_dir = os.path.join(split_dir, folder_name)
        if not os.path.isdir(class_dir):
            print(f"[WARNING] Folder not found, skipping: {class_dir}")
            continue
        for fname in os.listdir(class_dir):
            if fname.lower().endswith((".png", ".jpg", ".jpeg")):
                rows.append({
                    "filepath": os.path.join(class_dir, fname),
                    "label":    label_int,
                })
    df = pd.DataFrame(rows)
    print(f"  Loaded {len(df):,} images from {split_dir}")
    return df


# ─────────────────────────────────────────────────────────────────────────────
#  Augmentation pipelines
# ─────────────────────────────────────────────────────────────────────────────

def branch_a_transform(image_size: int, p: float):
    """Lighter augmentation for Branch A."""
    return A.Compose([
        A.Resize(image_size, image_size),
        A.HorizontalFlip(p=p),
        A.VerticalFlip(p=p * 0.5),
        A.RandomBrightnessContrast(brightness_limit=0.2, contrast_limit=0.2, p=p),
        A.HueSaturationValue(hue_shift_limit=10, sat_shift_limit=20, val_shift_limit=10, p=p * 0.5),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def branch_b_transform(image_size: int, p: float):
    """Heavier augmentation for Branch B (simulates a different 'view')."""
    return A.Compose([
        A.Resize(image_size, image_size),
        A.HorizontalFlip(p=p),
        A.VerticalFlip(p=p),
        A.ShiftScaleRotate(shift_limit=0.05, scale_limit=0.1, rotate_limit=30, p=p),
        A.RandomBrightnessContrast(brightness_limit=0.3, contrast_limit=0.3, p=p),
        A.HueSaturationValue(hue_shift_limit=20, sat_shift_limit=30, val_shift_limit=20, p=p),
        A.CLAHE(clip_limit=4.0, p=p * 0.6),
        A.GaussNoise(std_range=(0.05, 0.15), p=p * 0.4),
        A.CoarseDropout(num_holes_range=(4, 8), hole_height_range=(16, 32), hole_width_range=(16, 32), p=p * 0.3),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def val_transform(image_size: int):
    """Deterministic transform for validation / test — no augmentation."""
    return A.Compose([
        A.Resize(image_size, image_size),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


# ─────────────────────────────────────────────────────────────────────────────
#  Custom Dataset
# ─────────────────────────────────────────────────────────────────────────────

class DRDataset(Dataset):
    def __init__(self, df: pd.DataFrame, transform_a, transform_b):
        self.df          = df.reset_index(drop=True)
        self.transform_a = transform_a
        self.transform_b = transform_b

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row   = self.df.iloc[idx]
        image = np.array(Image.open(row["filepath"]).convert("RGB"))
        label = int(row["label"])
        img_a = self.transform_a(image=image)["image"]
        img_b = self.transform_b(image=image)["image"]
        return img_a, img_b, torch.tensor(label, dtype=torch.long)


# ─────────────────────────────────────────────────────────────────────────────
#  Build DataLoaders
# ─────────────────────────────────────────────────────────────────────────────

def get_dataloaders(image_size: int = IMAGE_SIZE,
                    batch_size: int = BATCH_SIZE,
                    num_workers: int = NUM_WORKERS):
    # Load each pre-split directory into a DataFrame
    print("[Dataset] Scanning folders...")
    train_df = build_dataframe_from_dir(TRAIN_DIR)
    test_df  = build_dataframe_from_dir(TEST_DIR)

    print(f"[Dataset] Train: {len(train_df):,} | Test: {len(test_df):,}")
    print(f"[Dataset] Train class dist: {dict(sorted(Counter(train_df['label'].tolist()).items()))}")
    print(f"[Dataset] Test  class dist: {dict(sorted(Counter(test_df['label'].tolist()).items()))}")

    t_a   = branch_a_transform(image_size, BRANCH_A_PROB)
    t_b   = branch_b_transform(image_size, BRANCH_B_PROB)
    t_val = val_transform(image_size)

    train_ds = DRDataset(train_df, transform_a=t_a,   transform_b=t_b)
    test_ds  = DRDataset(test_df,  transform_a=t_val, transform_b=t_val)

    # WeightedRandomSampler to handle class imbalance
    class_counts   = np.array([(train_df["label"] == c).sum() for c in range(NUM_CLASSES)])
    class_weights  = 1.0 / class_counts
    sample_weights = np.array([class_weights[int(l)] for l in train_df["label"]])
    sampler = WeightedRandomSampler(
        weights=torch.from_numpy(sample_weights).float(),
        num_samples=len(sample_weights),
        replacement=True,
    )

    train_loader = DataLoader(
        train_ds, batch_size=batch_size, sampler=sampler,
        num_workers=num_workers, pin_memory=PIN_MEMORY, drop_last=True,
    )
    test_loader = DataLoader(
        test_ds, batch_size=batch_size, shuffle=False,
        num_workers=num_workers, pin_memory=PIN_MEMORY,
    )

    return train_loader, test_loader, train_df, test_df
