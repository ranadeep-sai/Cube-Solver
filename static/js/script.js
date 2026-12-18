/* Cube Pilot - app flow: upload -> verify -> solve -> guided 3D playback. */
(() => {
  const $ = (id) => document.getElementById(id);
  const COLORS = ["white", "yellow", "red", "orange", "green", "blue"];
  const cube = new Cube3D($("cube"));
  let grids = null, timer = null, started = 0, solutionText = "", toastTimer;

  window.notify = (msg) => {
    const t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 3800);
  };

  const guide = new SolveGuide(cube, {
    update(s) {
      $("notation").textContent = s.move;
      $("explain").textContent = s.text;
      $("done").textContent = s.index;
      $("total").textContent = s.total;
      $("bar").style.width = s.total ? `${(100 * s.index) / s.total}%` : "0%";
      $("play").textContent = s.playing ? "Pause" : "Play";
      $("play").disabled = s.done;
      $("next").disabled = s.done;
      if (s.done && timer) {
        stopTimer();
        notify(`Solved in ${$("timer").textContent}!`);
      }
    },
  });

  function show(id) {
    ["step-upload", "step-verify", "step-solve"].forEach((s) => ($(s).hidden = s !== id));
    window.scrollTo(0, 0);
  }

  function startTimer() {
    stopTimer();
    started = Date.now();
    timer = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      $("timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }, 250);
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }

  function refreshUpload() {
    const ps = CubeUpload.photos, ok = ps.filter((p) => p.status === "ok");
    const ready = ps.length === 6 && ok.length === 6 && new Set(ok.map((p) => p.center)).size === 6;
    let msg = "All six faces found with distinct centre colours. Continue when ready.";
    if (!ready) {
      msg = ps.length < 6 ? `Add ${6 - ps.length} more photo(s), one per face.`
        : ps.some((p) => p.status === "loading") ? "Analysing photos…"
        : ps.some((p) => p.status === "error") ? "Replace the photos marked in red."
        : "Two photos show the same centre colour. Replace the duplicate.";
    }
    $("to-verify").disabled = !ready;
    $("upload-status").textContent = msg;
  }

  // Editable 3x3 grids per face. Centres are locked; tapping cycles colours.
  function buildEditor(photos) {
    grids = {};
    $("editor").innerHTML = "";
    for (const p of photos) {
      const g = p.grid.map((row) => [...row]);
      grids[p.center] = g;
      const card = document.createElement("div");
      card.className = "face";
      card.innerHTML = `<div class="face-title">${p.center} centre</div><div class="grid"></div>`;
      const gridEl = card.querySelector(".grid");
      g.forEach((row, r) => row.forEach((_, c) => {
        const centre = r === 1 && c === 1;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cell" + (!centre && p.conf[r][c] < 0.35 ? " low" : "");
        cell.dataset.color = g[r][c];
        cell.disabled = centre;
        cell.title = centre ? "Centre sticker (fixed)" : "Tap to change colour";
        cell.onclick = () => {
          g[r][c] = COLORS[(COLORS.indexOf(g[r][c]) + 1) % COLORS.length];
          cell.dataset.color = g[r][c];
          cell.classList.remove("low");
        };
        gridEl.appendChild(cell);
      }));
      $("editor").appendChild(card);
    }
  }

  async function requestSolve(payload) {
    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (d.ok) return d;
      notify(d.error || "Could not solve this cube.");
    } catch {
      notify("Network error. Please try again.");
    }
    return null;
  }

  function startSolution(d) {
    solutionText = d.moves.join(" ");
    $("solution").textContent = solutionText || "Already solved.";
    show("step-solve");
    guide.load(d.facelets, d.moves);
    if (d.moves.length) startTimer();
    else notify("This cube is already solved.");
  }

  function randomScramble(n = 22) {
    const faces = "URFDLB", suffix = ["", "'", "2"], out = [];
    while (out.length < n) {
      const f = faces[Math.floor(Math.random() * 6)];
      if (out.length && out[out.length - 1][0] === f) continue;
      out.push(f + suffix[Math.floor(Math.random() * 3)]);
    }
    return out;
  }

  $("to-verify").onclick = () => {
    buildEditor(CubeUpload.photos);
    show("step-verify");
  };
  $("retake").onclick = () => show("step-upload");
  $("confirm").onclick = async () => {
    const d = await requestSolve({ grids });
    if (d) startSolution(d);
  };
  $("scramble").onclick = async () => {
    cube.reset(SOLVED);
    await cube.run(randomScramble());
    const d = await requestSolve({ facelets: cube.readFacelets() });
    if (d) startSolution(d);
  };
  $("play").onclick = () => (guide.playing ? guide.pause() : guide.play());
  $("next").onclick = () => { guide.pause(); guide.next(); };
  $("prev").onclick = () => { guide.pause(); guide.prev(); };
  $("restart").onclick = () => { guide.restart(); startTimer(); };
  $("speed").onchange = (e) => { guide.speed = Number(e.target.value); };
  $("new").onclick = () => { guide.pause(); show("step-upload"); };
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(solutionText);
      notify("Solution copied.");
    } catch {
      notify("Copy blocked by the browser. Select the text instead.");
    }
  };

  CubeUpload.init(refreshUpload);
})();
