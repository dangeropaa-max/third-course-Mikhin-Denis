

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
    ],
  
    quads: [
      [0, 3, 2, 1], // задняя  (z = −1)
      [4, 5, 6, 7], // передняя (z = +1)
      [0, 1, 5, 4], // нижняя
      [3, 7, 6, 2], // верхняя
      [0, 4, 7, 3], // левая
      [1, 2, 6, 5]  // правая
    ],
    
    faceColors: ['#1a5fb4', '#3584e4', '#26a269', '#33d17a', '#e5a50a', '#c64600']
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
    ],
    quads: [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [3, 7, 6, 2],
      [0, 4, 7, 3],
      [1, 2, 6, 5]
    ],
    faceColors: ['#1a5fb4', '#3584e4', '#26a269', '#33d17a', '#e5a50a', '#c64600']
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
    ],
    
    quads: [
      [0, 1, 2, 3] 
    ],
    triangles: [
      [0, 1, 2], [0, 2, 3],      
      [0, 4, 1], [1, 4, 2],       
      [2, 4, 3], [3, 4, 0]
    ],
    faceColors: ['#1a5fb4', '#3584e4', '#26a269', '#33d17a', '#e5a50a', '#c64600']
  }
};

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
  const r = degrees * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]];
}
function rotationY(degrees) {
  const r = degrees * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]];
}
function rotationZ(degrees) {
  const r = degrees * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]];
}
function multiply4(a, b) {
  const result = Array.from({ length: 4 }, () => [0,0,0,0]);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++)
        result[i][j] += a[i][k] * b[k][j];
  return result;
}
function transform3D(m, p) {
  const v = [p.x, p.y, p.z, 1];
  const r = [0,0,0,0];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      r[i] += m[i][j] * v[j];
  return { x: r[0], y: r[1], z: r[2], w: r[3] };
}

function buildModelMatrix(s) {
  const T  = translation3D(0, 0, s.tz);
  const Rz = rotationZ(s.rz);
  const Ry = rotationY(s.ry);
  const Rx = rotationX(s.rx);
  const S  = scaling3D(s.scale, s.scale, s.scale);
  return multiply4(T, multiply4(Rz, multiply4(Ry, multiply4(Rx, S))));
}

function projectPerspective(p, W, H, focal) {
  if (p.z <= 0) return null;
  return { x: W/2 + focal * p.x / p.z, y: H/2 - focal * p.y / p.z, z: p.z };
}
function projectOrtho(p, W, H, orthoScale) {
  return { x: W/2 + p.x * orthoScale, y: H/2 - p.y * orthoScale, z: p.z };
}

function cutNear(a, b, near) {
  const t = (near - a.z) / (b.z - a.z);
  return {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
    z: near
  };
}

function clipPolygonNear(vertices, near = 0.1) {
  const output = [];
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    const inA = a.z >= near;
    const inB = b.z >= near;

    if (inA && inB) {
      output.push(b);
    } else if (inA && !inB) {
      output.push(cutNear(a, b, near));
    } else if (!inA && inB) {
      output.push(cutNear(a, b, near), b);
    }
  }
  return output;
}

function triangulateFan(points) {
  const result = [];
  for (let i = 1; i + 1 < points.length; i++) {
    result.push([points[0], points[i], points[i + 1]]);
  }
  return result;
}

function cross(u, v) {
  return {
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x
  };
}
function normal(a, b, c) {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  return cross(u, v);
}
function dot(a, b) {
  return a.x*b.x + a.y*b.y + a.z*b.z;
}
function frontFacing(a, b, c) {
  const n = normal(a, b, c);
  return dot(n, { x: -a.x, y: -a.y, z: -a.z }) > 1e-10;
}

function edgeFn(a, b, p) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

function barycentric(a, b, c, p) {
  const area = edgeFn(a, b, c);
  if (Math.abs(area) < 1e-12) return null;
  return {
    wa: edgeFn(b, c, p) / area,
    wb: edgeFn(c, a, p) / area,
    wc: edgeFn(a, b, p) / area
  };
}

function depthAt(weights, a, b, c, perspective) {
  const { wa, wb, wc } = weights;
  if (!perspective) {
    return wa * a.z + wb * b.z + wc * c.z;
  }
  const invZ = wa / a.z + wb / b.z + wc / c.z;
  return 1 / invZ;
}

function putPixel(pixels, width, x, y, color) {
  const offset = 4 * (y * width + x);
  pixels[offset]     = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = 255;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16)
  ];
}

function rasterTriangle(a, b, c, color, image, depth, perspective, stats) {
  const width = image.width;
  const height = image.height;
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));

  const eps = 1e-9;

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const weights = barycentric(a, b, c, { x: x + 0.5, y: y + 0.5 });
      if (!weights) return; // вырожденный

      if (weights.wa < -eps || weights.wb < -eps || weights.wc < -eps) continue;

      const z = depthAt(weights, a, b, c, perspective);
      if (!Number.isFinite(z) || z <= 0) continue;

      const index = y * width + x;
      if (z < depth[index]) {
        depth[index] = z;
        putPixel(image.data, width, x, y, color);
        stats.pixelsPassed++;
      }
    }
  }
}

const canvas = document.querySelector('#canvas');
const ctx = canvas.getContext('2d');

const els = {
  model: document.querySelector('#model'),
  mode: document.querySelector('#mode'),
  proj: document.querySelector('#proj'),
  rx: document.querySelector('#rx'),
  ry: document.querySelector('#ry'),
  rz: document.querySelector('#rz'),
  scale: document.querySelector('#scale'),
  tz: document.querySelector('#tz'),
  focal: document.querySelector('#focal'),
  orthoScale: document.querySelector('#orthoScale'),
  colorA: document.querySelector('#colorA'),
  colorB: document.querySelector('#colorB'),
  cull: document.querySelector('#cull'),
  play: document.querySelector('#play'),
  reset: document.querySelector('#reset'),
  order: document.querySelector('#order'),
  stats: document.querySelector('#stats')
};

const DEFAULTS = {
  model: 'cube',
  mode: 'filled',
  proj: 'persp',
  rx: 25, ry: 35, rz: 0,
  scale: 1,
  tz: 6,
  focal: 300,
  orthoScale: 120,
  colorA: '#1a5fb4',
  colorB: '#e01b24',
  cull: false,
  order: 'ab'
};

let state = { ...DEFAULTS };
let playing = false;
let lastTime = null;

const W = canvas.width;
const H = canvas.height;
const image = ctx.createImageData(W, H);
const depthBuffer = new Float64Array(W * H);

function clearBuffers() {
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i]     = 245;
    px[i + 1] = 245;
    px[i + 2] = 245;
    px[i + 3] = 255;
  }
  depthBuffer.fill(Infinity);
}

function getModelTriangles(model) {
  if (model.triangles) return model.triangles;
  return model.quads.flatMap(([a, b, c, d]) => [
    [a, b, c],
    [a, c, d]
  ]);
}

function drawScene() {
  clearBuffers();

  const model = MODELS[state.model];
  const M = buildModelMatrix(state);
  const points3D = model.vertices.map(v => transform3D(M, v));

  const projectFn = (p) => state.proj === 'persp'
    ? projectPerspective(p, W, H, state.focal)
    : projectOrtho(p, W, H, state.orthoScale);

  const stats = { trianglesAfterClip: 0, pixelsPassed: 0 };
  const perspective = state.proj 
  if (state.mode === 'filled') {
    const tris = getModelTriangles(model);
    const colors = model.faceColors.map((c, i) => {
      if (i === 0) return hexToRgb(state.colorA);
      if (i === 1) return hexToRgb(state.colorB);
      return hexToRgb(c);
    });

    for (let t = 0; t < tris.length; t++) {
      const [i0, i1, i2] = tris[t];
      let tri = [points3D[i0], points3D[i1], points3D[i2]];

      if (state.cull && !frontFacing(tri[0], tri[1], tri[2])) continue;

      const clipped = clipPolygonNear(tri, 0.1);
      if (clipped.length < 3) continue;

      const subTris = triangulateFan(clipped);
      const faceIndex = Math.floor(t / 2) % colors.length;
      const color = colors[faceIndex];

      for (const [a3, b3, c3] of subTris) {
        const pa = projectFn(a3);
        const pb = projectFn(b3);
        const pc = projectFn(c3);
        if (!pa || !pb || !pc) continue;

        rasterTriangle(pa, pb, pc, color, image, depthBuffer, perspective, stats);
        stats.trianglesAfterClip++;
      }
    }
  }
  drawOverlapTest(image, depthBuffer, perspective, stats);

  ctx.putImageData(image, 0, 0);

  if (state.mode === 'wire') {
    ctx.strokeStyle = '#1a5fb4';
    ctx.lineWidth = 1.5;

    for (const [i, j] of model.edges) {
      const a = points3D[i], b = points3D[j];
      const clipped = clipEdgeNear(a, b, 0.1);
      if (!clipped) continue;
      const [ca, cb] = clipped;
      const pa = projectFn(ca), pb = projectFn(cb);
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    ctx.fillStyle = '#e01b24';
    for (const p of points3D) {
      const sp = projectFn(p);
      if (!sp) continue;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    stats.trianglesAfterClip = 0;
    stats.pixelsPassed = 0;
  }

  els.stats.textContent =
    `Модель: ${state.model}   Режим: ${state.mode}   Проекция: ${state.proj}\n` +
    `Треугольников после отсечения: ${stats.trianglesAfterClip}\n` +
    `Пикселей прошло проверку глубины: ${stats.pixelsPassed}`;
}

function clipEdgeNear(a, b, near = 0.1) {
  const inA = a.z >= near, inB = b.z >= near;
  if (!inA && !inB) return null;
  if (inA && inB) return [a, b];
  const t = (near - a.z) / (b.z - a.z);
  const cut = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: near };
  return inA ? [a, cut] : [cut, b];
}

function drawOverlapTest(image, depth, perspective, stats) {
 
  const a = { x: W - 200, y: 20,  z: 3 }; 
  const b = { x: W - 20,  y: 20,  z: 3 };
  const c = { x: W - 110, y: 160, z: 3 };

  const d = { x: W - 200, y: 60,  z: 6 }; 
  const e = { x: W - 20,  y: 60,  z: 6 };
  const f = { x: W - 110, y: 200, z: 6 };

  const red  = hexToRgb(state.colorB); 
  const blue = hexToRgb(state.colorA);

  const drawA = () => rasterTriangle(a, b, c, red, image, depth, false, stats);
  const drawB = () => rasterTriangle(d, e, f, blue, image, depth, false, stats);

  if (state.order === 'ab') { drawA(); drawB(); }
  else { drawB(); drawA(); }
}

function readUI() {
  state.model = els.model.value;
  state.mode = els.mode.value;
  state.proj = els.proj.value;
  state.rx = +els.rx.value || 0;
  state.ry = +els.ry.value || 0;
  state.rz = +els.rz.value || 0;
  state.scale = Math.max(0.01, +els.scale.value || 1);
  state.tz = Math.max(0.5, +els.tz.value || 6);
  state.focal = Math.max(1, +els.focal.value || 300);
  state.orthoScale = Math.max(1, +els.orthoScale.value || 120);
  state.colorA = els.colorA.value;
  state.colorB = els.colorB.value;
  state.cull = els.cull.checked;
  state.order = els.order.value;
}

function writeUI() {
  els.model.value = state.model;
  els.mode.value = state.mode;
  els.proj.value = state.proj;
  els.rx.value = state.rx;
  els.ry.value = state.ry;
  els.rz.value = state.rz;
  els.scale.value = state.scale;
  els.tz.value = state.tz;
  els.focal.value = state.focal;
  els.orthoScale.value = state.orthoScale;
  els.colorA.value = state.colorA;
  els.colorB.value = state.colorB;
  els.cull.checked = state.cull;
  els.order.value = state.order;
}

[els.model, els.mode, els.proj, els.rx, els.ry, els.rz, els.scale, els.tz,
 els.focal, els.orthoScale, els.colorA, els.colorB, els.cull, els.order]
  .forEach(el => {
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
  els.play.textContent = playing ? 'Пауза' : ' Вращение';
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