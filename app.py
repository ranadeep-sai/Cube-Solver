"""Cube Pilot - Flask backend."""
from flask import Flask, jsonify, render_template, request

from cube_logic import CubeError, solve_facelets, solve_from_grids
from vision import DetectionError, analyze_photo

ALLOWED_EXT = {"jpg", "jpeg", "png", "webp"}

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/detect")
def detect():
    """Analyse one photo. Returns its centre colour and 3x3 sticker grid."""
    f = request.files.get("image")
    name = (f.filename or "") if f else ""
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if f is None or ext not in ALLOWED_EXT:
        return jsonify(ok=False, error="Please upload a JPG, PNG or WEBP photo."), 400
    try:
        return jsonify(ok=True, **analyze_photo(f.read()))
    except DetectionError as exc:
        return jsonify(ok=False, error=str(exc)), 422
    except Exception:
        app.logger.exception("Photo analysis failed")
        return jsonify(ok=False, error="Image processing failed. Try a different photo."), 500


@app.post("/api/solve")
def solve():
    """Validate and solve either {"grids": {...}} (from photos) or {"facelets": "..."}."""
    data = request.get_json(silent=True) or {}
    try:
        if "grids" in data:
            facelets, moves = solve_from_grids(data["grids"])
        else:
            facelets = str(data.get("facelets", ""))
            moves = solve_facelets(facelets)
    except CubeError as exc:
        return jsonify(ok=False, error=str(exc)), 422
    return jsonify(ok=True, facelets=facelets, moves=moves, count=len(moves))


@app.errorhandler(413)
def too_large(_):
    return jsonify(ok=False, error="Photo is too large (max 12 MB)."), 413


if __name__ == "__main__":
    app.run(debug=True)
