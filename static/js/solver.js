/* Cube Pilot - guided, step-by-step playback of the Kociemba solution on the 3D cube. */
const FACE_NAME = { U: "top", D: "bottom", L: "left", R: "right", F: "front", B: "back" };

function explain(move) {
  const face = FACE_NAME[move[0]], s = move.slice(1);
  if (s === "2") return `Turn the ${face} face half a turn.`;
  return `Turn the ${face} face ${s === "'" ? "counter-clockwise" : "clockwise"}.`;
}

function inverse(move) {
  if (move.endsWith("2")) return move;
  return move.endsWith("'") ? move[0] : move[0] + "'";
}

class SolveGuide {
  constructor(cube, ui) {
    this.cube = cube;
    this.ui = ui;
    this.start = "";
    this.moves = [];
    this.index = 0;
    this.playing = false;
    this.busy = false;
    this.speed = 1;
  }

  load(facelets, moves) {
    this.start = facelets;
    this.moves = moves;
    this.index = 0;
    this.playing = false;
    this.cube.reset(facelets);
    this.render();
  }

  duration() {
    return 900 / this.speed;
  }

  async next() {
    if (this.busy || this.index >= this.moves.length) return;
    this.busy = true;
    await this.cube.turn(this.moves[this.index], this.duration());
    this.index++;
    this.busy = false;
    this.render();
  }

  async prev() {
    if (this.busy || this.index === 0) return;
    this.busy = true;
    await this.cube.turn(inverse(this.moves[this.index - 1]), this.duration());
    this.index--;
    this.busy = false;
    this.render();
  }

  async play() {
    if (this.playing) return;
    this.playing = true;
    this.render();
    while (this.playing && this.index < this.moves.length) await this.next();
    this.playing = false;
    this.render();
  }

  pause() {
    this.playing = false;
    this.render();
  }

  restart() {
    if (this.busy) return;
    this.playing = false;
    this.index = 0;
    this.cube.reset(this.start);
    this.render();
  }

  render() {
    const n = this.moves.length, done = n > 0 && this.index === n, cur = this.moves[this.index];
    this.ui.update({
      index: this.index,
      total: n,
      done,
      playing: this.playing,
      move: done ? "✓" : cur || "–",
      text: n === 0 ? "This cube is already solved." : done ? "Solved! Every face is a single colour." : explain(cur),
    });
  }
}
