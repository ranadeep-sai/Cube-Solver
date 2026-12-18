/* Cube Pilot - 3D cube model (Three.js r128). Facelet order U R F D L B. */
const SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
const FACE_ORDER = "URFDLB";
const FACE_HEX = { U: 0xffffff, R: 0xc41e3a, F: 0x009e60, D: 0xffd500, L: 0xff5f15, B: 0x0051ba };
// For each face, as seen from outside: outward normal, screen-right, screen-up
const FACE_AXES = {
  U: [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  R: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  F: [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  D: [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  L: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  B: [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
};
const SPACING = 1.04;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Exact rotation of an integer vector about a unit axis by a multiple of 90 degrees
function rotate(v, axis, deg) {
  const t = (deg * Math.PI) / 180;
  const c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t));
  const cross = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]];
  const d = dot(axis, v);
  return [0, 1, 2].map((i) => Math.round(v[i] * c + cross[i] * s + axis[i] * d * (1 - c)));
}

class Cube3D {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.camera.position.set(5, 4.5, 7.5);
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(4, 6, 5);
    this.scene.add(sun);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.reset(SOLVED);
    const loop = () => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    loop();
  }

  resize() {
    const w = this.host.clientWidth || 300, h = this.host.clientHeight || 340;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // Build 27 cubies at home positions, then colour each sticker from the facelet string
  reset(facelets) {
    this.root.clear();
    this.cubies = [];
    const boxGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const stickerGeo = new THREE.PlaneGeometry(0.84, 0.84);
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          const group = new THREE.Group();
          const box = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 }));
          group.add(box);
          group.position.set(x * SPACING, y * SPACING, z * SPACING);
          this.root.add(group);
          this.cubies.push({ c: [x, y, z], group, box });
        }
    FACE_ORDER.split("").forEach((face, f) => {
      const [n, right, up] = FACE_AXES[face];
      for (let k = 0; k < 9; k++) {
        const row = Math.floor(k / 3), col = k % 3;
        const c = [0, 1, 2].map((i) => n[i] + (col - 1) * right[i] + (1 - row) * up[i]);
        const cubie = this.cubies.find((q) => q.c.every((v, i) => v === c[i]));
        const letter = facelets[f * 9 + k];
        const mesh = new THREE.Mesh(stickerGeo, new THREE.MeshStandardMaterial({ color: FACE_HEX[letter], roughness: 0.3 }));
        mesh.position.set(n[0] * 0.51, n[1] * 0.51, n[2] * 0.51);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n));
        mesh.userData = { letter, n };
        cubie.group.add(mesh);
      }
    });
  }

  // Turn one face: "U", "U'" (counter-clockwise) or "U2". ms=0 applies instantly.
  turn(move, ms = 0) {
    const [axis] = FACE_AXES[move[0]];
    const suffix = move.slice(1);
    const deg = suffix === "2" ? 180 : suffix === "'" ? 90 : -90;   // clockwise = -90 about the outward normal
    const layer = this.cubies.filter((q) => dot(q.c, axis) === 1);
    const pivot = new THREE.Group();
    this.root.add(pivot);
    layer.forEach((q) => {
      pivot.attach(q.group);
      q.box.material.emissive.setHex(ms ? 0x3a3a3a : 0);   // highlight the layer being turned
    });
    const end = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis), (deg * Math.PI) / 180);
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const k = ms ? Math.min(1, (now - t0) / ms) : 1;
        pivot.quaternion.copy(new THREE.Quaternion().slerp(end, 1 - Math.pow(1 - k, 3)));
        if (k < 1) return requestAnimationFrame(step);
        layer.forEach((q) => {
          this.root.attach(q.group);
          q.box.material.emissive.setHex(0);
          q.c = rotate(q.c, axis, deg);
          q.group.position.set(q.c[0] * SPACING, q.c[1] * SPACING, q.c[2] * SPACING);
        });
        this.root.remove(pivot);
        resolve();
      };
      if (ms) requestAnimationFrame(step); else step(0);
    });
  }

  async run(moves, ms = 0) {
    for (const m of moves) await this.turn(m, ms);
  }

  // Read the current state back as a facelet string (used for random scrambles)
  readFacelets() {
    const out = new Array(54).fill("?");
    for (const q of this.cubies) {
      for (const m of q.group.children) {
        if (!m.userData.n) continue;
        const g = new THREE.Vector3(...m.userData.n).applyQuaternion(q.group.quaternion);
        const gn = [Math.round(g.x), Math.round(g.y), Math.round(g.z)];
        const face = FACE_ORDER.split("").find((F) => FACE_AXES[F][0].every((v, i) => v === gn[i]));
        const [, right, up] = FACE_AXES[face];
        const col = dot(q.c, right) + 1, row = 1 - dot(q.c, up);
        out[FACE_ORDER.indexOf(face) * 9 + row * 3 + col] = m.userData.letter;
      }
    }
    return out.join("");
  }
}
