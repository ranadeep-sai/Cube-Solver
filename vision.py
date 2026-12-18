"""Sticker detection for one photo of a cube face (OpenCV + LAB colour)."""
import cv2
import numpy as np

# Approximate OpenCV-LAB reference colours (8-bit L, a, b)
REFS = {
    "white": (238, 128, 130),
    "yellow": (222, 126, 208),
    "red": (120, 195, 178),
    "orange": (168, 172, 200),
    "green": (130, 70, 165),
    "blue": (80, 148, 68),
}
NAMES = list(REFS)
REF_ARR = np.array(list(REFS.values()), np.float32)
L_WEIGHT = np.array([0.5, 1.0, 1.0], np.float32)  # lightness varies most with lighting
MAX_DIST = 55.0


class DetectionError(Exception):
    """A photo could not be analysed. The message is shown to the user."""


def analyze_photo(data: bytes) -> dict:
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise DetectionError("This file is not a readable image.")
    scale = 720 / max(img.shape[:2])
    if scale < 1:
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    h, w = img.shape[:2]

    # Normalise lighting, then classify every pixel against the six colours
    l, a, b = cv2.split(cv2.cvtColor(img, cv2.COLOR_BGR2LAB))
    l = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(l)
    pix = cv2.merge((l, a, b)).reshape(-1, 3).astype(np.float32)
    dist = np.sqrt((((pix[:, None, :] - REF_ARR[None]) * L_WEIGHT) ** 2).sum(-1))
    labels = np.where(dist.min(1) < MAX_DIST, dist.argmin(1), -1).reshape(h, w)

    # Sticker candidates: solid, roughly square colour blobs of a sensible size
    big = max(h, w)
    blobs = []  # (colour index, cx, cy, area, side)
    kernel = np.ones((3, 3), np.uint8)
    for idx in range(len(NAMES)):
        mask = cv2.morphologyEx(((labels == idx) * 255).astype(np.uint8), cv2.MORPH_OPEN, kernel)
        for cnt in cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
            x, y, bw, bh = cv2.boundingRect(cnt)
            if not (0.015 * big <= min(bw, bh) and max(bw, bh) <= 0.25 * big):
                continue
            if max(bw, bh) > 1.5 * min(bw, bh) or cv2.contourArea(cnt) < 0.6 * bw * bh:
                continue
            blobs.append((idx, x + bw / 2, y + bh / 2, bw * bh, bw))

    if len(blobs) < 9:
        raise DetectionError("Too few stickers visible. Fill the frame with one face, in even light.")

    # Group nearby blobs (single-link). The cube face is the largest group.
    side = float(np.median([b[4] for b in blobs]))
    pts = np.array([[b[1], b[2]] for b in blobs], np.float32)
    parent = list(range(len(blobs)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(blobs)):
        for j in range(i + 1, len(blobs)):
            if np.hypot(*(pts[i] - pts[j])) < 2.1 * side:
                parent[find(i)] = find(j)
    groups = {}
    for i in range(len(blobs)):
        groups.setdefault(find(i), []).append(i)
    face = max(groups.values(), key=len)

    # Fit grid axes from the face's bounding rectangle, then bin stickers into rows and columns
    (cx, cy), _, angle = cv2.minAreaRect(pts[face])
    th = np.deg2rad(angle)
    dx, dy = pts[face, 0] - cx, pts[face, 1] - cy
    u = dx * np.cos(th) + dy * np.sin(th)
    v = -dx * np.sin(th) + dy * np.cos(th)

    def to_bins(vals):
        lo, hi = np.percentile(vals, 4), np.percentile(vals, 96)
        t = np.clip((vals - lo) / max(hi - lo, 1e-6), 0, 0.999)
        return (t * 3).astype(int)

    cols, rows = to_bins(u), to_bins(v)
    cell = [[None] * 3 for _ in range(3)]
    for k, i in enumerate(face):
        r, c = rows[k], cols[k]
        if cell[r][c] is None or blobs[i][3] > blobs[cell[r][c]][3]:
            cell[r][c] = i
    if any(cell[r][c] is None for r in range(3) for c in range(3)):
        raise DetectionError("Could not find all 9 stickers. Retake with the full face sharp and well lit.")

    def confidence(i):
        px, py = int(blobs[i][1]), int(blobs[i][2])
        d = np.sort(dist[py * w + px])
        return round(float((d[1] - d[0]) / (d[1] + 1e-6)), 2)

    names = [[NAMES[blobs[cell[r][c]][0]] for c in range(3)] for r in range(3)]
    conf = [[confidence(cell[r][c]) for c in range(3)] for r in range(3)]
    return {"center": names[1][1], "grid": names, "conf": conf}
