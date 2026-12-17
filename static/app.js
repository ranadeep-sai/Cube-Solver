
const FACES = [
    ['U', 'Up'],
    ['R', 'Right'],
    ['F', 'Front'],
    ['D', 'Down'],
    ['L', 'Left'],
    ['B', 'Back']
];

const COLOR_NAMES = [
    'White',
    'Yellow',
    'Red',
    'Orange',
    'Blue',
    'Green'
];

const COLOR_HEX = {
    U: '#f5f5ed',
    R: '#e53935',
    F: '#18a66a',
    D: '#ffd928',
    L: '#ff8b25',
    B: '#2877e8'
};

const faceImages = {};
const detected = {};
const selected = {};
const streams = {};

let moves = [];
let step = 0;
let playing = false;
let playTimer = null;

let scene, camera, renderer, cubeGroup;
let viewAngle = 0;

const $ = id => document.getElementById(id);


// ========================================
// INITIALIZE CUBE FACE CARDS
// ========================================

function initCards() {
    $('faceGrid').innerHTML = FACES.map(([key, name]) => `
        <div class="face-card">

            <div class="face-top">
                <span>${name} <small>(${key})</small></span>
                <small id="state-${key}">Not added</small>
            </div>

            <canvas
                class="preview"
                id="preview-${key}"
                width="360"
                height="288">
            </canvas>

            <div class="upload-row">

                <label>
                    Upload photo
                    <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        id="file-${key}">
                </label>

                <button
                    type="button"
                    onclick="clearFace('${key}')">
                    Clear
                </button>

            </div>
        </div>
    `).join('');

    FACES.forEach(([k]) => {
        $(`file-${k}`).addEventListener('change', e => {
            if (e.target.files[0]) {
                loadFile(k, e.target.files[0]);
            }
        });
    });
}


// ========================================
// IMAGE UPLOAD AND PREVIEW
// ========================================

function loadFile(k, file) {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
        faceImages[k] = img;

        drawPreview(k);

        $(`state-${k}`).textContent = 'Photo ready';

        URL.revokeObjectURL(url);

        updateProgress();
    };

    img.onerror = () => {
        alert('Could not read that image. Please try another photo.');
        URL.revokeObjectURL(url);
    };

    img.src = url;
}


function drawPreview(k) {
    const c = $(`preview-${k}`);
    const ctx = c.getContext('2d');
    const img = faceImages[k];

    if (!img) return;

    ctx.clearRect(0, 0, c.width, c.height);

    const scale = Math.min(
        c.width / img.width,
        c.height / img.height
    );

    const w = img.width * scale;
    const h = img.height * scale;

    ctx.drawImage(
        img,
        (c.width - w) / 2,
        (c.height - h) / 2,
        w,
        h
    );

    ctx.strokeStyle = '#315efb';
    ctx.lineWidth = 2;

    for (let i = 1; i < 3; i++) {

        ctx.beginPath();
        ctx.moveTo(c.width * i / 3, 0);
        ctx.lineTo(c.width * i / 3, c.height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, c.height * i / 3);
        ctx.lineTo(c.width, c.height * i / 3);
        ctx.stroke();
    }
}


// ========================================
// CLEAR CUBE FACE
// ========================================

function clearFace(k) {
    delete faceImages[k];
    delete detected[k];

    $(`file-${k}`).value = '';
    $(`state-${k}`).textContent = 'Not added';

    const c = $(`preview-${k}`);

    c.getContext('2d').clearRect(
        0,
        0,
        c.width,
        c.height
    );

    updateProgress();
}


// ========================================
// UPLOAD PROGRESS
// ========================================

function updateProgress() {
    const n = FACES.filter(([k]) => faceImages[k]).length;

    $('progressFill').style.width = (n / 6 * 100) + '%';

    $('progressLabel').textContent =
        `${n} of 6 sides captured`;

    $('detectBtn').disabled = n !== 6;
}

$('detectBtn').disabled = true;

$('detectBtn').onclick = detectColors;


// ========================================
// RGB TO LAB COLOR CONVERSION
// ========================================

function rgbToLab(r, g, b) {

    r /= 255;
    g /= 255;
    b /= 255;

    [r, g, b] = [r, g, b].map(v =>
        v > 0.04045
            ? Math.pow((v + 0.055) / 1.055, 2.4)
            : v / 12.92
    );

    let x = (
        r * 0.4124 +
        g * 0.3576 +
        b * 0.1805
    ) / 0.95047;

    let y =
        r * 0.2126 +
        g * 0.7152 +
        b * 0.0722;

    let z = (
        r * 0.0193 +
        g * 0.1192 +
        b * 0.9505
    ) / 1.08883;

    const f = v =>
        v > 0.008856
            ? Math.cbrt(v)
            : 7.787 * v + 16 / 116;

    return [
        116 * f(y) - 16,
        500 * (f(x) - f(y)),
        200 * (f(y) - f(z))
    ];
}


// ========================================
// SAMPLE IMAGE COLOR
// ========================================

function samplePatch(ctx, x, y) {

    const d = ctx.getImageData(
        Math.round(x) - 5,
        Math.round(y) - 5,
        10,
        10
    ).data;

    const arr = [[], [], []];

    for (let i = 0; i < d.length; i += 4) {
        arr[0].push(d[i]);
        arr[1].push(d[i + 1]);
        arr[2].push(d[i + 2]);
    }

    return arr.map(a => {
        a.sort((x, y) => x - y);
        return a[Math.floor(a.length / 2)];
    });
}


// ========================================
// AUTOMATIC COLOR DETECTION
// ========================================

function detectColors() {

    if (FACES.some(([k]) => !faceImages[k])) {
        return;
    }

    const centers = {};

    FACES.forEach(([k]) => {

        const c = document.createElement('canvas');

        c.width = 360;
        c.height = 288;

        const ctx = c.getContext('2d');
        const img = faceImages[k];

        const s = Math.min(
            360 / img.width,
            288 / img.height
        );

        const w = img.width * s;
        const h = img.height * s;

        ctx.drawImage(
            img,
            (360 - w) / 2,
            (288 - h) / 2,
            w,
            h
        );

        centers[k] = samplePatch(ctx, 180, 144);
    });


    FACES.forEach(([k]) => {

        const c = document.createElement('canvas');

        c.width = 360;
        c.height = 288;

        const ctx = c.getContext('2d');
        const img = faceImages[k];

        const s = Math.min(
            360 / img.width,
            288 / img.height
        );

        const w = img.width * s;
        const h = img.height * s;

        ctx.drawImage(
            img,
            (360 - w) / 2,
            (288 - h) / 2,
            w,
            h
        );

        detected[k] = [];

        for (let row = 0; row < 3; row++) {

            for (let col = 0; col < 3; col++) {

                const rgb = samplePatch(
                    ctx,
                    60 + col * 120,
                    48 + row * 96
                );

                let best = 'U';
                let dist = Infinity;

                for (const [face, center] of Object.entries(centers)) {

                    const a = rgbToLab(...rgb);
                    const b = rgbToLab(...center);

                    const d = Math.hypot(
                        a[0] - b[0],
                        a[1] - b[1],
                        a[2] - b[2]
                    );

                    if (d < dist) {
                        dist = d;
                        best = face;
                    }
                }

                detected[k].push(best);
            }
        }

        detected[k][4] = k;
    });

    renderVerification();

    $('verifyPanel').classList.remove('hidden');

    $('verifyPanel').scrollIntoView({
        behavior: 'smooth'
    });
}


// ========================================
// VERIFY DETECTED COLORS
// ========================================

function renderVerification() {

    $('verifyGrid').innerHTML = FACES.map(([k, name]) => `

        <div class="verify-face">

            <h3>${name} face (${k})</h3>

            <div class="stickers">

                ${detected[k].map((v, i) => `

                    <button
                        class="sticker ${i === 4 ? 'center' : ''}"
                        title="${v}"
                        style="background:${COLOR_HEX[v] || '#888888'}"
                        onclick="cycleSticker('${k}',${i})">
                    </button>

                `).join('')}

            </div>

        </div>

    `).join('');
}


window.cycleSticker = (face, i) => {

    if (i === 4) return;

    const order = 'URFDLB';
    const cur = detected[face][i];

    detected[face][i] =
        order[(order.indexOf(cur) + 1) % 6];

    renderVerification();
};


// ========================================
// SEND CUBE DATA TO SOLVER
// ========================================

$('solveBtn').onclick = async () => {

    const facelets = 'URFDLB'
        .split('')
        .map(k => detected[k].join(''))
        .join('');

    $('status').className = 'status';

    $('status').textContent =
        'Checking cube and calculating solution…';

    $('solveBtn').disabled = true;

    try {

        const res = await fetch('/api/solve', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                facelets
            })
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(
                data.error || 'Could not solve this cube.'
            );
        }

        moves = data.moves;
        step = 0;

        $('moveCount').textContent =
            `${data.count} MOVES`;

        $('solutionPanel').classList.remove('hidden');

        renderMoves();
        init3D();
        updateStep();

        $('status').textContent = 'Solution found!';
        $('status').className = 'status good';

        $('solutionPanel').scrollIntoView({
            behavior: 'smooth'
        });

    } catch (e) {

        $('status').textContent = e.message;

    } finally {

        $('solveBtn').disabled = false;
    }
};


// ========================================
// DISPLAY SOLUTION MOVES
// ========================================

function renderMoves() {

    $('moveList').innerHTML = moves.map((m, i) => `

        <button
            class="move-chip ${i === step - 1 ? 'active' : ''}"
            onclick="goToStep(${i + 1})">

            ${i + 1}. ${m}

        </button>

    `).join('');
}


window.goToStep = (n) => {

    stopPlay();

    step = n;

    rebuildCubeAtStep();
    updateStep();
};


// ========================================
// UPDATE CURRENT SOLUTION STEP
// ========================================

function updateStep() {

    const m = step
        ? moves[step - 1]
        : 'Ready';

    $('currentMove').textContent = m;

    $('stepCounter').textContent =
        `Move ${step} of ${moves.length}`;

    $('moveExplanation').textContent = step
        ? describeMove(m)
        : 'Press play to see the solution.';

    $('prevBtn').disabled = step === 0;

    $('nextBtn').disabled =
        step >= moves.length;

    $('playBtn').textContent = playing
        ? 'Ⅱ Pause'
        : step === moves.length
            ? '↻ Replay'
            : '▶ Play';

    renderMoves();
}


// ========================================
// EXPLAIN EACH MOVE
// ========================================

function describeMove(m) {

    const names = {
        R: 'Right',
        L: 'Left',
        U: 'Up',
        D: 'Down',
        F: 'Front',
        B: 'Back'
    };

    let d = m.includes('2')
        ? 'half-turn'
        : m.includes("'")
            ? 'counter-clockwise'
            : 'clockwise';

    return `${names[m[0]]} face, ${d}.`;
}


// ========================================
// PLAY / PAUSE SOLUTION
// ========================================

function stopPlay() {

    playing = false;

    if (playTimer) {
        clearInterval(playTimer);
    }

    playTimer = null;
}


$('playBtn').onclick = () => {

    if (playing) {

        stopPlay();
        updateStep();

        return;
    }

    if (step >= moves.length) {

        step = 0;
        rebuildCubeAtStep();
    }

    playing = true;

    updateStep();

    playTimer = setInterval(() => {

        if (step >= moves.length) {

            stopPlay();
            updateStep();

            return;
        }

        step++;

        rebuildCubeAtStep();
        updateStep();

    }, 850);
};


// ========================================
// NEXT AND PREVIOUS MOVES
// ========================================

$('nextBtn').onclick = () => {

    if (step < moves.length) {

        step++;

        rebuildCubeAtStep();
        updateStep();
    }
};


$('prevBtn').onclick = () => {

    if (step > 0) {

        step--;

        rebuildCubeAtStep();
        updateStep();
    }
};


// ========================================
// SCAN AGAIN AND CLEAR
// ========================================

$('scanAgainBtn').onclick = () => {

    stopPlay();

    $('solutionPanel').classList.add('hidden');
    $('verifyPanel').classList.add('hidden');

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
};


$('clearBtn').onclick = () => {

    FACES.forEach(([k]) => clearFace(k));

    $('verifyPanel').classList.add('hidden');
    $('solutionPanel').classList.add('hidden');
};


// ========================================
// CAMERA ACCESS
// ========================================

async function startCamera() {

    try {

        const stream =
            await navigator.mediaDevices.getUserMedia({

                video: {
                    facingMode: {
                        ideal: 'environment'
                    }
                },

                audio: false
            });

        $('video').srcObject = stream;

        streams.camera = stream;

        $('cameraWrap').classList.remove('hidden');

    } catch (e) {

        $('cameraError').textContent =
            'Allow camera access and open this site using HTTPS or localhost. '
            + e.message;

        $('cameraPermission').classList.remove('hidden');
    }
}


$('cameraBtn').onclick = startCamera;


// ========================================
// CLOSE CAMERA
// ========================================

function closeCamera() {

    if (streams.camera) {

        streams.camera.getTracks().forEach(t => {
            t.stop();
        });
    }

    streams.camera = null;

    $('cameraWrap').classList.add('hidden');
}


$('closeCameraBtn').onclick = closeCamera;

$('cameraErrorClose').onclick = () => {
    $('cameraPermission').classList.add('hidden');
};


// ========================================
// CAPTURE CAMERA IMAGE
// ========================================

$('captureBtn').onclick = () => {

    const v = $('video');
    const c = document.createElement('canvas');

    c.width = v.videoWidth;
    c.height = v.videoHeight;

    c.getContext('2d').drawImage(
        v,
        0,
        0
    );

    const img = new Image();

    img.onload = () => {

        const k = $('cameraFace').value;

        faceImages[k] = img;

        drawPreview(k);

        $(`state-${k}`).textContent = 'Photo ready';

        updateProgress();
    };

    img.src = c.toDataURL('image/jpeg', 0.92);
};


// ========================================
// INITIALIZE THREE.JS 3D VIEWER
// ========================================

function init3D() {

    const host = $('cube3d');

    host.innerHTML = '';

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
        38,
        host.clientWidth / host.clientHeight,
        0.1,
        100
    );

    camera.position.set(5, 5, 7);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true
    });

    renderer.setPixelRatio(
        Math.min(devicePixelRatio, 2)
    );

    renderer.setSize(
        host.clientWidth,
        host.clientHeight
    );

    host.appendChild(renderer.domElement);

    scene.add(
        new THREE.AmbientLight(0xffffff, 1.5)
    );

    const light = new THREE.DirectionalLight(
        0xffffff,
        2
    );

    light.position.set(4, 7, 6);

    scene.add(light);

    cubeGroup = new THREE.Group();

    scene.add(cubeGroup);

    buildSolvedCube();

    const animate = () => {

        if (!renderer) return;

        requestAnimationFrame(animate);

        renderer.render(scene, camera);
    };

    animate();

    window.addEventListener('resize', resize3D);
}


// ========================================
// RESIZE 3D VIEWER
// ========================================

function resize3D() {

    if (!renderer) return;

    const host = $('cube3d');

    camera.aspect =
        host.clientWidth / host.clientHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        host.clientWidth,
        host.clientHeight
    );
}


// ========================================
// CUBE FACE COLORS
// ========================================

const paint = {

    U: 0xf5f5ed,
    D: 0xffd928,
    R: 0xe53935,
    L: 0xff8b25,
    F: 0x18a66a,
    B: 0x2877e8

};


// ========================================
// BUILD SOLVED 3D CUBE
// ========================================

function buildSolvedCube() {

    while (cubeGroup.children.length) {

        const o = cubeGroup.children[0];

        cubeGroup.remove(o);

        o.geometry?.dispose();
    }

    for (let x = -1; x <= 1; x++) {

        for (let y = -1; y <= 1; y++) {

            for (let z = -1; z <= 1; z++) {

                const mats = [

                    new THREE.MeshStandardMaterial({
                        color: x === 1
                            ? paint.R
                            : 0x202938
                    }),

                    new THREE.MeshStandardMaterial({
                        color: x === -1
                            ? paint.L
                            : 0x202938
                    }),

                    new THREE.MeshStandardMaterial({
                        color: y === 1
                            ? paint.U
                            : 0x202938
                    }),

                    new THREE.MeshStandardMaterial({
                        color: y === -1
                            ? paint.D
                            : 0x202938
                    }),

                    new THREE.MeshStandardMaterial({
                        color: z === 1
                            ? paint.F
                            : 0x202938
                    }),

                    new THREE.MeshStandardMaterial({
                        color: z === -1
                            ? paint.B
                            : 0x202938
                    })

                ];

                const mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(
                        0.96,
                        0.96,
                        0.96
                    ),
                    mats
                );

                mesh.position.set(x, y, z);

                cubeGroup.add(mesh);
            }
        }
    }

    cubeGroup.rotation.set(
        -0.35,
        0.55,
        0
    );
}


// ========================================
// REBUILD CUBE AT SELECTED STEP
// ========================================

function rebuildCubeAtStep() {

    // Rebuild the cube and replay moves
    // up to the selected step.

    buildSolvedCube();

    for (let i = 0; i < step; i++) {

        applyMoveVisual(moves[i]);
    }
}


// ========================================
// APPLY MOVE TO 3D CUBE
// ========================================

function applyMoveVisual(move) {

    const face = move[0];

    const axisMap = {

        R: [0, 1, 0],
        L: [0, -1, 0],

        U: [1, 1, 0],
        D: [1, -1, 0],

        F: [2, 1, 0],
        B: [2, -1, 0]

    };

    const [axis, sign] = axisMap[face];

    const amount = move.includes('2')
        ? 2
        : 1;

    const dir = move.includes("'")
        ? -1
        : 1;

    const angle =
        -sign * dir * Math.PI / 2 * amount;

    const rot = new THREE.Matrix4().makeRotationAxis(

        new THREE.Vector3(
            axis === 0 ? 1 : 0,
            axis === 1 ? 1 : 0,
            axis === 2 ? 1 : 0
        ),

        angle
    );

    cubeGroup.children.forEach(mesh => {

        const coord = mesh.position.getComponent(axis);

        if (Math.round(coord) === sign) {

            mesh.position.applyMatrix4(rot);

            mesh.quaternion.setFromRotationMatrix(

                rot.clone().multiply(
                    new THREE.Matrix4().makeRotationFromQuaternion(
                        mesh.quaternion
                    )
                )
            );
        }
    });
}


// ========================================
// 3D VIEW CONTROLS
// ========================================

$('rotateLeft').onclick = () => {
    cubeGroup.rotation.y -= 0.35;
};

$('rotateRight').onclick = () => {
    cubeGroup.rotation.y += 0.35;
};

$('resetView').onclick = () => {
    cubeGroup.rotation.set(-0.35, 0.55, 0);
};


// ========================================
// START APPLICATION
// ========================================

initCards();
