from flask import Flask, render_template, request, jsonify
import kociemba

app = Flask(__name__)

@app.get("/")
def index():
    return render_template("index.html")

@app.post("/api/solve")
def solve():
    data = request.get_json(silent=True) or {}
    facelets = str(data.get("facelets", "")).upper().replace(" ", "")
    # Kociemba facelet order: U, R, F, D, L, B
    if len(facelets) != 54:
        return jsonify(error="The cube description must contain exactly 54 stickers."), 400
    allowed = set("URFDLB")
    if any(c not in allowed for c in facelets):
        return jsonify(error="Invalid cube notation. Only U, R, F, D, L and B are allowed."), 400
    counts = {c: facelets.count(c) for c in allowed}
    if any(n != 9 for n in counts.values()):
        return jsonify(error="Each face colour must appear exactly 9 times. Please check the detected colours."), 400
    try:
        solution = kociemba.solve(facelets)
        moves = solution.split()
        return jsonify(solution=solution, moves=moves, count=len(moves))
    except Exception as exc:
        return jsonify(error="This colour arrangement is not a valid, solvable 3×3 cube. Check face orientation and sticker colours.", detail=str(exc)), 422

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
