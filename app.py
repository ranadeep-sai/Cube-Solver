
from flask import Flask, render_template, request, jsonify
import kociemba


# ========================================
# INITIALIZE FLASK APPLICATION
# ========================================

app = Flask(__name__)


# ========================================
# HOME PAGE
# ========================================

@app.get("/")
def index():
    return render_template("index.html")


# ========================================
# RUBIK'S CUBE SOLVER API
# ========================================

@app.post("/api/solve")
def solve():

    # Get JSON data from frontend
    data = request.get_json(silent=True) or {}

    # Extract cube facelet configuration
    facelets = str(
        data.get("facelets", "")
    ).upper().replace(" ", "")

    # ====================================
    # VALIDATE STICKER COUNT
    # ====================================

    if len(facelets) != 54:

        return jsonify(
            error="The cube description must contain exactly 54 stickers."
        ), 400

    # ====================================
    # VALIDATE CUBE NOTATION
    # ====================================

    allowed = set("URFDLB")

    if any(c not in allowed for c in facelets):

        return jsonify(
            error="Invalid cube notation. Only U, R, F, D, L and B are allowed."
        ), 400

    # ====================================
    # VALIDATE COLOR COUNTS
    # ====================================

    counts = {
        c: facelets.count(c)
        for c in allowed
    }

    if any(n != 9 for n in counts.values()):

        return jsonify(
            error="Each face colour must appear exactly 9 times. Please check the detected colours."
        ), 400

    # ====================================
    # CALCULATE CUBE SOLUTION
    # ====================================

    try:

        solution = kociemba.solve(facelets)

        moves = solution.split()

        return jsonify(
            solution=solution,
            moves=moves,
            count=len(moves)
        )

    except Exception as exc:

        return jsonify(
            error="This colour arrangement is not a valid, solvable 3×3 cube. Check face orientation and sticker colours.",
            detail=str(exc)
        ), 422


# ========================================
# RUN APPLICATION LOCALLY
# ========================================

if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
