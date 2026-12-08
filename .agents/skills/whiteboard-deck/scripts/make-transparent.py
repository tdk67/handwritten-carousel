"""Extract crisp transparent RGBA PNGs from pure-white whiteboard infographics."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image


def estimate_background_white(rgb: np.ndarray, border_px: int = 12) -> np.ndarray:
    """Estimate the white canvas color from the outer border ring."""
    h, w, _ = rgb.shape
    b = max(2, min(border_px, h // 10, w // 10))
    border_samples = np.concatenate(
        [
            rgb[:b, :, :].reshape(-1, 3),
            rgb[-b:, :, :].reshape(-1, 3),
            rgb[:, :b, :].reshape(-1, 3),
            rgb[:, -b:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    median_bg = np.median(border_samples, axis=0)
    return np.clip(median_bg, 235.0, 255.0)


def extract_transparent_rgba(
    img: Image.Image,
    low_thresh: float = 14.0,
    high_thresh: float = 52.0,
    invert_dark: bool = False,
    trim: bool = False,
    pad: int = 24,
) -> tuple[Image.Image, dict]:
    """Remove white matte with color decontamination to avoid edge halos."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    bg = estimate_background_white(rgb)

    weights = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    lum = rgb @ weights
    bg_lum = float(bg @ weights)

    darkness = np.maximum(0.0, bg_lum - lum)
    saturation = rgb.max(axis=2) - rgb.min(axis=2)
    ink_strength = np.maximum(darkness, saturation * 1.4)

    denom = max(1.0, high_thresh - low_thresh)
    alpha = np.clip((ink_strength - low_thresh) / denom, 0.0, 1.0)

    # Decontaminate partial-alpha fringe pixels against the measured white background
    safe_alpha = np.maximum(alpha[..., None], 0.05)
    rgb_out = (rgb - (1.0 - alpha[..., None]) * bg[None, None, :]) / safe_alpha
    rgb_out = np.clip(rgb_out, 0.0, 255.0)

    if invert_dark:
        # Turn low-saturation dark marker ink into warm chalk-white for dark slides
        out_sat = rgb_out.max(axis=2) - rgb_out.min(axis=2)
        dark_neutral = (out_sat < 42.0) & (alpha > 0.02)
        if np.any(dark_neutral):
            out_lum = rgb_out @ weights
            target_lum = np.clip(248.0 - out_lum * 0.65, 195.0, 248.0)
            rgb_out[dark_neutral, 0] = target_lum[dark_neutral]
            rgb_out[dark_neutral, 1] = target_lum[dark_neutral] * 0.98
            rgb_out[dark_neutral, 2] = target_lum[dark_neutral] * 0.93

    # Zero RGB for fully transparent pixels to keep PNG size small
    rgb_out[alpha <= 0.004] = 0.0

    alpha_u8 = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8)
    rgba = np.dstack([np.round(rgb_out).astype(np.uint8), alpha_u8])
    out_img = Image.fromarray(rgba, mode="RGBA")

    if trim:
        ys, xs = np.where(alpha_u8 > 15)
        if len(xs) > 0 and len(ys) > 0:
            x0 = max(0, int(xs.min()) - pad)
            y0 = max(0, int(ys.min()) - pad)
            x1 = min(out_img.width, int(xs.max()) + 1 + pad)
            y1 = min(out_img.height, int(ys.max()) + 1 + pad)
            out_img = out_img.crop((x0, y0, x1, y1))

    final_alpha = np.asarray(out_img)[:, :, 3]
    total_px = final_alpha.size
    stats = {
        "bg_estimated": [round(float(v), 1) for v in bg],
        "output_size": [out_img.width, out_img.height],
        "transparent_pct": round(float(np.sum(final_alpha <= 10) * 100.0 / total_px), 2),
        "opaque_pct": round(float(np.sum(final_alpha >= 220) * 100.0 / total_px), 2),
    }
    return out_img, stats


def process_file(src: Path, dst: Path, args: argparse.Namespace) -> dict:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as img:
        out_img, stats = extract_transparent_rgba(
            img,
            low_thresh=args.low_thresh,
            high_thresh=args.high_thresh,
            invert_dark=args.invert_dark,
            trim=args.trim,
            pad=args.pad,
        )
        out_img.save(dst, format="PNG", optimize=True)
    stats["input"] = str(src)
    stats["output"] = str(dst)
    return stats


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract crisp RGBA transparency from white-background whiteboard infographics."
    )
    parser.add_argument("input", nargs="?", help="Input image path (single-file mode).")
    parser.add_argument("output", nargs="?", help="Output PNG path (single-file mode).")
    parser.add_argument("--dir", help="Input directory for batch mode.")
    parser.add_argument("--out-dir", help="Output directory for batch mode.")
    parser.add_argument("--trim", action="store_true", help="Crop transparent outer margin.")
    parser.add_argument("--pad", type=int, default=24, help="Padding px when --trim is used.")
    parser.add_argument("--invert-dark", action="store_true", help="Convert dark ink to light chalk.")
    parser.add_argument("--low-thresh", type=float, default=14.0, help="Transparency cutoff.")
    parser.add_argument("--high-thresh", type=float, default=52.0, help="Full-opacity threshold.")

    args = parser.parse_args()
    reports: list[dict] = []

    if args.dir:
        in_dir = Path(args.dir)
        out_dir = Path(args.out_dir) if args.out_dir else in_dir
        image_exts = {".png", ".jpg", ".jpeg", ".webp"}
        files = sorted(p for p in in_dir.iterdir() if p.is_file() and p.suffix.lower() in image_exts)
        if not files:
            raise SystemExit(f"No images found in {in_dir}")
        for src in files:
            dst = out_dir / f"{src.stem}.png"
            reports.append(process_file(src, dst, args))
    elif args.input and args.output:
        reports.append(process_file(Path(args.input), Path(args.output), args))
    else:
        parser.error("Provide <input> <output> or --dir <raw_dir> --out-dir <rgba_dir>.")

    print(json.dumps({"ok": True, "processed": reports}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
