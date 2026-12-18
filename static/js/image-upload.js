/* Cube Pilot - photo intake: drag & drop, multi-select, camera, replace/remove, per-photo detection. */
(() => {
  const MAX = 6, EXT = /\.(jpe?g|png|webp)$/i;
  const tiles = document.getElementById("tiles");
  const fileInput = document.getElementById("file-input");
  const camInput = document.getElementById("cam-input");
  const drop = document.getElementById("dropzone");
  const photos = [];
  let seq = 0, replaceId = null, onChange = () => {};

  function addFiles(files) {
    for (const f of files) {
      if (!EXT.test(f.name) && !/^image\/(jpeg|png|webp)$/.test(f.type)) {
        notify(`${f.name}: only JPG, PNG or WEBP are supported.`);
        continue;
      }
      if (photos.length >= MAX) {
        notify("Six photos maximum. Remove one to add another.");
        break;
      }
      const item = { id: ++seq, file: f, url: URL.createObjectURL(f), status: "loading", error: "" };
      photos.push(item);
      analyse(item);
    }
    render();
  }

  function replaceFile(id, file) {
    const item = photos.find((p) => p.id === id);
    if (!item) return;
    URL.revokeObjectURL(item.url);
    item.file = file;
    item.url = URL.createObjectURL(file);
    analyse(item);
  }

  function removeItem(id) {
    const i = photos.findIndex((p) => p.id === id);
    if (i < 0) return;
    URL.revokeObjectURL(photos[i].url);
    photos.splice(i, 1);
    render();
    onChange();
  }

  async function analyse(item) {
    item.status = "loading";
    render();
    const body = new FormData();
    body.append("image", item.file, item.file.name);
    try {
      const res = await fetch("/api/detect", { method: "POST", body });
      const d = await res.json();
      if (d.ok) Object.assign(item, { status: "ok", center: d.center, grid: d.grid, conf: d.conf });
      else Object.assign(item, { status: "error", error: d.error || "Detection failed." });
    } catch {
      Object.assign(item, { status: "error", error: "Network error. Please retry." });
    }
    render();
    onChange();
  }

  function render() {
    const centres = photos.filter((p) => p.status === "ok").map((p) => p.center);
    tiles.innerHTML = "";
    for (const p of photos) {
      const dup = p.status === "ok" && centres.filter((c) => c === p.center).length > 1;
      const label = p.status === "ok" ? (dup ? `${p.center} centre: duplicate face` : `${p.center} centre ✓`)
        : p.status === "loading" ? "Analysing…" : p.error;
      const el = document.createElement("div");
      el.className = `tile ${dup ? "warn" : p.status}`;
      el.dataset.id = p.id;
      el.innerHTML = `<img alt="Cube face photo"><div class="lbl"></div>
        <div class="acts"><button type="button" data-act="replace">Replace</button>
        <button type="button" data-act="remove" class="ghost">Remove</button></div>`;
      el.querySelector("img").src = p.url;
      el.querySelector(".lbl").textContent = label;
      tiles.appendChild(el);
    }
  }

  tiles.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const id = Number(btn.closest(".tile").dataset.id);
    if (btn.dataset.act === "remove") removeItem(id);
    else { replaceId = id; fileInput.click(); }
  });

  fileInput.addEventListener("change", () => {
    const files = [...fileInput.files];
    if (replaceId !== null && files[0]) replaceFile(replaceId, files[0]);
    else addFiles(files);
    replaceId = null;
    fileInput.value = "";
  });

  camInput.addEventListener("change", () => {
    addFiles([...camInput.files]);
    camInput.value = "";
  });

  document.getElementById("pick").onclick = () => { replaceId = null; fileInput.click(); };
  document.getElementById("snap").onclick = () => camInput.click();

  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.add("over");
  }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.remove("over");
  }));
  drop.addEventListener("drop", (e) => addFiles([...e.dataTransfer.files]));

  window.CubeUpload = {
    photos,
    init(cb) { onChange = cb; render(); cb(); },
    clear() { photos.splice(0).forEach((p) => URL.revokeObjectURL(p.url)); render(); onChange(); },
  };
})();
