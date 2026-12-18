"""Cube validation and Kociemba solving.

Facelet order is U R F D L B, nine stickers per face, row by row as seen from outside.
Colours map to faces through the centre stickers (standard Western scheme:
white top, green front, red right).
"""
import itertools
from collections import Counter

import kociemba

FACES = "URFDLB"
CENTRE_TO_FACE = {"white": "U", "red": "R", "green": "F",
                  "yellow": "D", "orange": "L", "blue": "B"}
FACE_TO_CENTRE = {v: k for k, v in CENTRE_TO_FACE.items()}


class CubeError(Exception):
    """The cube is invalid or cannot be solved. The message is shown to the user."""


def _rotate(grid, turns):
    """Rotate a 3x3 grid clockwise by `turns` quarter turns."""
    for _ in range(turns):
        grid = [list(row) for row in zip(*grid[::-1])]
    return grid


def solve_facelets(facelets):
    """Solve a 54-character facelet string in U R F D L B order."""
    if len(facelets) != 54 or set(facelets) - set(FACES):
        raise CubeError("Cube data must be 54 characters from U R F D L B.")
    try:
        return kociemba.solve(facelets).split()
    except Exception as exc:
        raise CubeError(f"Impossible cube configuration ({exc}).") from None


def solve_from_grids(grids):
    """Validate six photographed faces and solve them.

    grids: {centre colour: 3x3 list of colour names}, one entry per face.
    A photo can be rotated by 0, 90, 180 or 270 degrees, so every combination
    is tried and the first one that forms a legal cube is solved.
    Returns (facelet_string, moves).
    """
    if set(grids) != set(CENTRE_TO_FACE):
        raise CubeError("Six different centre colours are needed: white, yellow, red, orange, green and blue.")
    for centre, grid in grids.items():
        if len(grid) != 3 or any(len(row) != 3 for row in grid) or grid[1][1] != centre:
            raise CubeError(f"The {centre} face grid is malformed.")

    counts = Counter(c for grid in grids.values() for row in grid for c in row)
    unknown = [c for c in counts if c not in CENTRE_TO_FACE]
    if unknown:
        raise CubeError("Unknown sticker colours: " + ", ".join(unknown) + ".")
    bad = [c for c in CENTRE_TO_FACE if counts.get(c, 0) != 9]
    if bad:
        raise CubeError("Each colour must appear exactly 9 times. Fix: " + ", ".join(bad) + ".")

    faces = [grids[FACE_TO_CENTRE[f]] for f in FACES]
    for turns in itertools.product(range(4), repeat=6):
        facelets = "".join(
            CENTRE_TO_FACE[c]
            for grid, t in zip(faces, turns)
            for row in _rotate(grid, t)
            for c in row
        )
        try:
            return facelets, kociemba.solve(facelets).split()
        except Exception:
            continue
    raise CubeError("These stickers do not form a legal cube. Correct the orange stickers and confirm again.")
