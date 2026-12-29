import { growTree } from './tree.js';

const canvas = document.querySelector('#tree');
const ctx = canvas.getContext('2d');
const form = document.querySelector('#form');
const input = document.querySelector('#word');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const DURATION = 3600;
const SAND = '#ddd0b6';
const SOIL = '#4a3626';
const BARK = '#6d4e38';
const STONES = ['#8b7c66', '#9d8d74', '#77695a'];
const HORIZON = 0.88; // 地平線の高さ。style.css の 0.12 と合わせて 1

let word = '';
let tree = null;
let view = { scale: 1, x: 0 };
let frame = 0;

// 木がちょうど収まる大きさと、横の位置を決める
function fit({ branches, leaves }) {
  const xs = [...branches.map((b) => b.x2), ...leaves.map((l) => l.x)];
  const ys = [...branches.map((b) => b.y2), ...leaves.map((l) => l.y)];
  const left = Math.min(...xs) - 0.04;
  const right = Math.max(...xs) + 0.04;
  const top = Math.min(...ys) - 0.04;
  const scale = Math.min((canvas.width * 0.94) / (right - left), (canvas.height * (HORIZON - 0.03)) / -top);
  return { scale, x: canvas.width / 2 - ((left + right) / 2) * scale };
}

const amount = (progress, { start, end }) =>
  Math.min(1, Math.max(0, (progress - start) / (end - start)));

// 先へ行くほど細くなる枝
function drawBranch(branch, t, thickness) {
  const { x1, y1 } = branch;
  const x2 = x1 + (branch.x2 - x1) * t;
  const y2 = y1 + (branch.y2 - y1) * t;
  const from = (branch.width * thickness) / 2;
  const to = from + ((branch.width2 * thickness) / 2 - from) * t;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.arc(x1, y1, from, angle + Math.PI / 2, angle - Math.PI / 2);
  ctx.arc(x2, y2, to, angle - Math.PI / 2, angle + Math.PI / 2);
  ctx.fill();
}

function drawTrunk(t, thickness) {
  const { point, grain } = tree.trunk;
  const steps = 120;
  const [left, right] = [-1, 1].map((side) =>
    Array.from({ length: steps + 1 }, (_, i) => point(-0.12 + (1.12 * t * i) / steps, side * thickness)));
  const outline = [...left, ...right.reverse()];
  ctx.fillStyle = BARK;
  ctx.beginPath();
  for (const [x, y] of outline) ctx.lineTo(x, y);
  ctx.fill();
  if (t === 1) {
    // 枝分かれとのつなぎ目を丸める
    const [x, y] = point(1, 0);
    ctx.beginPath();
    ctx.arc(x, y, 0.086 * thickness, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  for (const [x, y] of outline) ctx.lineTo(x, y);
  ctx.clip(); // すじが幹からはみ出さないように
  for (const { line, top, light, width } of grain) {
    if (top > t) continue;
    ctx.strokeStyle = light ? '#a07c5c' : '#432e21';
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x, y] of line) ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

// 地面。中央が height だけ盛り上がり、両端は地平線に重なる
function drawHill(color, height, spread, rough) {
  const edge = 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-edge, 1);
  for (let x = -edge; x <= edge; x += 0.02) {
    const near = Math.exp(-((x / spread) ** 2));
    ctx.lineTo(x, near * (-height + rough * (Math.sin(x * 21) + 0.6 * Math.sin(x * 47 + 1))));
  }
  ctx.lineTo(edge, 1);
  ctx.fill();
}

// 下半分が土にうもれた石
function drawStone({ x, y, width, height, tilt, tone, moss }) {
  const dome = (color, scale, bottom) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, width * scale, height, tilt, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(x, y + bottom, x - width * scale * Math.cos(tilt), y - width * scale * Math.sin(tilt));
    ctx.fill();
  };
  dome(STONES[tone], 1, height * 0.5);
  if (moss) dome('#66713c', 0.9, -height * 0.9);
}

function drawGrass({ x, y, blades }) {
  ctx.strokeStyle = '#7d8648';
  ctx.lineWidth = 0.009;
  for (const [lean, height] of blades) {
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.3, y);
    ctx.quadraticCurveTo(x + lean * 0.4, y - height * 0.7, x + lean, y - height);
    ctx.stroke();
  }
}

// 幹に巻くしめ縄と、紙垂（しで）
function drawRope(progress) {
  const t = Math.min(1, Math.max(0, (progress - 0.8) / 0.15));
  if (t === 0) return;
  const [x1, y] = tree.trunk.point(0.62, -1.06);
  const [x2] = tree.trunk.point(0.62, 1.06);
  const x = (x1 + x2) / 2;
  const half = (x2 - x1) / 2;
  const sag = half * 0.3;
  const thick = half * 0.27;
  const rope = (u) => y + sag * (1 - u * u);
  ctx.globalAlpha = t;

  ctx.fillStyle = '#f6efe0';
  for (const u of [-0.55, 0, 0.55]) {
    const w = half * 0.17;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(x + u * half - w + i * w * 0.45, rope(u) + thick * 0.3 + i * w * 1.2, w, w * 1.25);
    }
  }

  ctx.strokeStyle = '#c9a868';
  ctx.lineWidth = thick;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.quadraticCurveTo(x, y + sag * 2, x2, y);
  ctx.stroke();

  // 縄のより目
  ctx.strokeStyle = '#8b6b4a';
  ctx.lineWidth = thick * 0.12;
  for (let u = -0.96; u <= 1; u += 0.16) {
    ctx.beginPath();
    ctx.moveTo(x + u * half - thick * 0.2, rope(u) + thick * 0.4);
    ctx.lineTo(x + u * half + thick * 0.2, rope(u) - thick * 0.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function draw(progress) {
  const size = canvas.width;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = SAND;
  ctx.fillRect(0, 0, size, size);

  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, size * HORIZON);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const thickness = 0.35 + 0.65 * progress; // 伸びながら太くなる

  drawHill('#6a5a38', 0.06, 0.48, 0.004); // 奥の、苔むした地面

  ctx.fillStyle = BARK;
  for (const branch of tree.branches.slice(4)) {
    const t = amount(progress, branch);
    if (t > 0) drawBranch(branch, t, thickness);
  }
  const { end } = tree.branches[3];
  drawTrunk(Math.min(1, progress / end), thickness);
  drawRope(progress);

  // 手前の土を幹の裾にかぶせて、うもれさせる
  drawHill(SOIL, 0.012, 0.5, 0.011);
  tree.stones.forEach(drawStone);
  tree.grasses.forEach(drawGrass);

  for (const leaf of tree.leaves) {
    const t = amount(progress, leaf);
    if (t === 0) continue;
    ctx.fillStyle = leaf.color;
    ctx.beginPath();
    ctx.ellipse(leaf.x, leaf.y, leaf.size * t, leaf.size * leaf.shape * t, leaf.angle, 0, Math.PI * 2);
    ctx.fill();
  }
}

function grow(next) {
  word = next;
  tree = growTree(word);
  view = fit(tree);
  canvas.setAttribute('aria-label', `「${word}」にこたえた木`);
  cancelAnimationFrame(frame);
  if (still.matches) {
    draw(1);
    return;
  }
  const began = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, now - began) / DURATION);
    draw(t);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const next = input.value.trim();
  if (next) grow(next);
});

document.querySelector('#save').addEventListener('click', () => {
  cancelAnimationFrame(frame);
  draw(1);
  canvas.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${word.replace(/[\\/:*?"<>|]/g, '_')}の木.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
});

grow(input.value);
