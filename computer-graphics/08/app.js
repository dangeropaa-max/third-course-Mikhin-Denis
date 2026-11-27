// ---------- Геометрия ----------
const MODELS = {
  cube: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },  { x: -1, y: 1, z: -1 },
      { x: -1, y: -1, z: 1 },  { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },   { x: -1, y: 1, z: 1 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ]
  },
  box: {
    vertices: [
      { x: -1.5, y: -0.7, z: -0.5 }, { x: 1.5, y: -0.7, z: -0.5 },
      { x: 1.5, y: 0.7, z: -0.5 },   { x: -1.5, y: 0.7, z: -0.5 },
      { x: -1.5, y: -0.7, z: 0.5 },  { x: 1.5, y: -0.7, z: 0.5 },
      { x: 1.5, y: 0.7, z: 0.5 },    { x: -1.5, y: 0.7, z: 0.5 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7]
    ]
  },
  pyramid: {
    vertices: [
      { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 },
      { x: 1, y: -1, z: 1 },   { x: -1, y: -1, z: 1 },
      { x: 0, y: 1.2, z: 0 }
    ],
    edges: [
      [0,1],[1,2],[2,3],[3,0],
      [0,4],[1,4],[2,4],[3,4]
    ]
  }
};

// ---------- Матрицы 4×4 ----------
function identity4() {
  return [
    [1,0,0,0],
    [0,1,0,0],
    [0,0,1,0],
    [0,0,0,1]
  ];
}

function translation3D(tx, ty, tz) {
  return [
    [1,0,0,tx],
    [0,1,0,ty],
    [0,0,1,tz],
    [0,0,0,1]
  ];
}

function scaling3D(sx, sy, sz) {
  return [
    [sx,0,0,0],
    [0,sy,0,0],
    [0,0,sz,0],
    [0,0,0,1]
  ];
}

function rotationX(degrees) {
  const r = degrees * Math.PI / 180;
  const c = Math.cos(r), s = Math.sin(r);
  return [
    [1,0,0,0],
    [0,c,-s,0],
    [0,s,c,0],
    [0,0,0,1]
  ];
}

function rotationY(degrees) {
  const r = degrees * Math.PI / 180;
  const c = Math.cos(r), s = Math.sin(r);
  return [
    [c,0,s,0],
    [0,1,0,0],
    [-s,0,c,0],
    [0,0,0,1]
  ];
}

function rotationZ(degrees) {
  const r = degrees * Math.PI / 180;
  const c = Math.cos(r), s = Math.sin(r);
  return [
    [c,-s,0,0],
    [s,c,0,0],
    [0,0,1,0],
    [0,0,0,1]
  ];
}

function multiply4(a, b) {
  const result = Array.from({ length: 4 }, () => [0,0,0,0]);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < 4; k++) {
        result[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return result;
}

function transform3D(m, p) {
  const v = [p.x, p.y, p.z, 1];
  const r = [0,0,0,0];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      r[i] += m[i][j] * v[j];
    }
  }
  return { x: r[0], y: r[1], z: r[2], w: r[3] };
}

function projectOrtho(p, width, height, orthoScale) {
  return {
    x: width / 2 + p.x * orthoScale,
    y: height / 2 - p.y * orthoScale
  };
}


function projectPerspective(p, width, height, focal) {
  if (p.z <= 0) return null;
  return {
    x: width / 2 + focal * p.x / p.z,
    y: height / 2 - focal * p.y / p.z
  };
}


function clipEdgeNear(a, b, near = 0.1) {
  const inA = a.z >= near;
  const inB = b.z >= near;
  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];

  const t = (near - a.z) / (b.z - a.z);
  const cut = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near
  };
  return inA ? [a, cut] : [cut, b];
}

const canvas = document.querySelector('#canvas');
const ctx = canvas.getContext('2d');

const els = {
  model: document.querySelector('#model'),
  rx: document.querySelector('#rx'),
  ry: document.querySelector('#ry'),
  rz: document.querySelector('#rz'),
  scale: document.querySelector('#scale'),
  tz: document.querySelector('#tz'),
  proj: document.querySelector('#proj'),
  focal: document.querySelector('#focal'),
  orthoScale: document.querySelector('#orthoScale'),
  play: document.querySelector('#play'),
  reset: document.querySelector('#reset'),
  vIndex: document.querySelector('#vIndex'),
  matrixOut: document.querySelector('#matrixOut')
};

const DEFAULTS = {
  model: 'cube',
  rx: 0, ry: 0, rz: 0,
  scale: 1,
  tz: 6,
  proj: 'persp',
  focal: 300,
  orthoScale: 120
};

let state = { ...DEFAULTS };
let playing = false;
let lastTime = null;

function buildModelMatrix(s) {
  const T  = translation3D(0, 0, s.tz);
  const Rz = rotationZ(s.rz);
  const Ry = rotationY(s.ry);
  const Rx = rotationX(s.rx);
  const S  = scaling3D(s.scale, s.scale, s.scale);

  return multiply4(T, multiply4(Rz, multiply4(Ry, multiply4(Rx, S))));
}

function applyProjection(p, W, H) {
  if (state.proj === 'persp') {
    return projectPerspective(p, W, H, state.focal);
  }
  return projectOrtho(p, W, H, state.orthoScale);
}

function drawScene() {
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const model = MODELS[state.model];
  const M = buildModelMatrix(state);
  const points3D = model.vertices.map(v => transform3D(M, v));

  ctx.strokeStyle = '#1a5fb4';
  ctx.lineWidth = 1.5;

  for (const [i, j] of model.edges) {
    const clipped = clipEdgeNear(points3D[i], points3D[j], 0.1);
    if (!clipped) continue;
    const [a, b] = clipped;

    const pa = applyProjection(a, W, H);
    const pb = applyProjection(b, W, H);
    if (!pa || !pb) continue;

    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  const vi = Math.min(Math.max(0, +els.vIndex.value || 0), model.vertices.length - 1);
  const vp = points3D[vi];
  const screen = applyProjection(vp, W, H);

  if (screen) {
    ctx.fillStyle = '#e01b24';
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  updateDebug(model, M, points3D, vi, screen);
}

function updateDebug(model, M, points3D, vi, screen) {
  const local = model.vertices[vi];
  const world = points3D[vi];

  document.querySelector('#d_local_x').textContent = local.x.toFixed(3);
  document.querySelector('#d_local_y').textContent = local.y.toFixed(3);
  document.querySelector('#d_local_z').textContent = local.z.toFixed(3);

  document.querySelector('#d_world_x').textContent = world.x.toFixed(3);
  document.querySelector('#d_world_y').textContent = world.y.toFixed(3);
  document.querySelector('#d_world_z').textContent = world.z.toFixed(3);

  if (screen) {
    document.querySelector('#d_screen_x').textContent = screen.x.toFixed(1);
    document.querySelector('#d_screen_y').textContent = screen.y.toFixed(1);
    document.querySelector('#d_visible').textContent = 'видима';
  } else {
    document.querySelector('#d_screen_x').textContent = '—';
    document.querySelector('#d_screen_y').textContent = '—';
    document.querySelector('#d_visible').textContent = 'невидима';
  }

  const rows = M.map(r => r.map(v => v.toFixed(3).padStart(8)).join(' '));
  els.matrixOut.textContent = rows.join('\n');
}

function readUI() {
  state.model = els.model.value;
  state.rx = +els.rx.value || 0;
  state.ry = +els.ry.value || 0;
  state.rz = +els.rz.value || 0;
  state.scale = Math.max(0.01, +els.scale.value || 1);
  state.tz = Math.max(0.5, +els.tz.value || 6);
  state.proj = els.proj.value;
  state.focal = Math.max(1, +els.focal.value || 300);
  state.orthoScale = Math.max(1, +els.orthoScale.value || 120);
}

function writeUI() {
  els.model.value = state.model;
  els.rx.value = state.rx;
  els.ry.value = state.ry;
  els.rz.value = state.rz;
  els.scale.value = state.scale;
  els.tz.value = state.tz;
  els.proj.value = state.proj;
  els.focal.value = state.focal;
  els.orthoScale.value = state.orthoScale;
}

[els.model, els.rx, els.ry, els.rz, els.scale, els.tz, els.proj,
 els.focal, els.orthoScale, els.vIndex].forEach(el => {
  el.addEventListener('input', () => { readUI(); drawScene(); });
  el.addEventListener('change', () => { readUI(); drawScene(); });
});

els.reset.addEventListener('click', () => {
  state = { ...DEFAULTS };
  playing = false;
  lastTime = null;
  els.play.textContent = ' Вращение';
  writeUI();
  drawScene();
});

els.play.addEventListener('click', () => {
  playing = !playing;
  els.play.textContent = playing ? ' Пауза' : ' Вращение';
  lastTime = null;
  if (playing) requestAnimationFrame(frame);
});

function frame(ts) {
  if (!playing) return;
  if (lastTime !== null) {
    const dt = (ts - lastTime) / 1000;
    state.ry += 30 * dt;
    els.ry.value = state.ry;
  }
  lastTime = ts;
  drawScene();
  requestAnimationFrame(frame);
}

writeUI();
drawScene();