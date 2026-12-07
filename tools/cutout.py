"""Remove the flat background from MiniMax images and crop to the subject.

Usage: python3 tools/cutout.py IN.jpg OUT.png [--keep-small]
- background colour = median of the border pixels (works for pale mint or white)
- mask = pixels whose Lab distance to the background exceeds a threshold, closed + hole-filled
- keeps the largest connected blob (+ blobs touching / near it), drops stray signatures/watermarks
- soft 1.5 px edge, light de-spill toward the background colour
"""
import sys
import numpy as np
import cv2
from scipy import ndimage as ndi


def cutout(src: str, dst: str, keep_small: bool = False, pad: int = 12) -> tuple[int, int]:
    img = cv2.imread(src, cv2.IMREAD_COLOR)
    h, w = img.shape[:2]
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    b = 6
    border = np.concatenate([lab[:b].reshape(-1, 3), lab[-b:].reshape(-1, 3), lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    spread = np.percentile(np.linalg.norm(border - bg, axis=1), 95)
    dist = np.linalg.norm(lab - bg, axis=2)
    thr = max(10.0, spread * 1.6 + 4)
    mask = dist > thr
    mask = ndi.binary_closing(mask, structure=np.ones((5, 5)), iterations=2)
    mask = ndi.binary_fill_holes(mask)
    mask = ndi.binary_opening(mask, structure=np.ones((3, 3)))
    lbl, n = ndi.label(mask)
    if n == 0:
        raise SystemExit(f"no subject found in {src}")
    sizes = ndi.sum(mask, lbl, range(1, n + 1))
    main = int(np.argmax(sizes)) + 1
    keep = lbl == main
    if not keep_small:
        # keep other blobs that are large (>3% of main) and close to the main blob (props, effects)
        near = ndi.binary_dilation(keep, iterations=max(6, int(0.03 * max(h, w))))
        for i, s in enumerate(sizes, 1):
            if i != main and s > 0.03 * sizes[main - 1] and (near & (lbl == i)).any():
                keep |= lbl == i
    else:
        keep = mask
    # soft alpha: solid inside, distance-based ramp on a thin rim
    grown = ndi.binary_dilation(keep, iterations=2)
    soft = np.clip((dist - thr * 0.5) / (thr * 0.9), 0, 1)
    alpha = np.where(grown, soft, 0.0).astype(np.float32)
    alpha[ndi.binary_erosion(keep, iterations=2)] = 1.0
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
    alpha[ndi.binary_erosion(keep, iterations=4)] = 1.0
    # de-spill: pull semi-transparent edge colours away from the background colour
    rgb = img.astype(np.float32)
    bg_bgr = cv2.cvtColor(np.uint8([[bg]]), cv2.COLOR_LAB2BGR)[0, 0].astype(np.float32)
    a3 = np.clip(alpha, 0.05, 1)[..., None]
    part = ((alpha > 0) & (alpha < 1))[..., None]
    rgb = np.where(part, np.clip((rgb - bg_bgr * (1 - a3)) / a3, 0, 255), rgb)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    ys, xs = np.where(alpha > 0.02)
    y0, y1 = max(0, ys.min() - pad), min(h, ys.max() + pad + 1)
    x0, x1 = max(0, xs.min() - pad), min(w, xs.max() + pad + 1)
    out = out[y0:y1, x0:x1]
    cv2.imwrite(dst, out)
    return out.shape[1], out.shape[0]


if __name__ == "__main__":
    print(cutout(sys.argv[1], sys.argv[2], "--keep-small" in sys.argv))
