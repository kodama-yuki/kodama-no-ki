import { growTree } from './tree.js';

const canvas = document.querySelector('#tree');
const ctx = canvas.getContext('2d');
const form = document.querySelector('#form');
const input = document.querySelector('#word');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const DURATION = 3600;

let word = '';
let tree = { branches: [], leaves: [], roots: [] };
let view = { scale: 1, x: 0 };
let frame = 0;

// 木がちょうど収まる大きさと、横の位置を決める
function fit({ branches, leaves }) {
  const xs = [...branches.map((b) => b.x2), ...leaves.map((l) => l.x)];
  const ys = [...branches.map((b) => b.y2), ...leaves.map((l) => l.y)];
  const left = Math.min(...xs) - 0.04;
  const right = Math.max(...xs) + 0.04;
  const top = Math.min(...ys) - 0.04;
  const scale = Math.min((canvas.width * 0.94) / (right - left), (canvas.height * 0.86) / -top);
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
  if (y1 === 0) {
    // 根元は丸めず、根につなげる
    ctx.moveTo(x1 - from * 0.5, y1);
    ctx.lineTo(x1 + from * 0.5, y1);
    ctx.lineTo(x2 + to, y2);
    ctx.lineTo(x2 - to, y2);
    ctx.fill();
    ctx.beginPath();
  } else {
    ctx.arc(x1, y1, from, angle + Math.PI / 2, angle - Math.PI / 2);
  }
  ctx.arc(x2, y2, to, angle - Math.PI / 2, angle + Math.PI / 2);
  ctx.fill();
}

// 地面をはって、先が土にもぐる根
function drawRoot(root, t, thickness) {
  const steps = 18;
  const middle = [];
  const left = [];
  const right = [];
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * t;
    const r = 1 - s;
    const x = r * r * root.x1 + 2 * r * s * root.cx + s * s * root.x2;
    const y = r * r * root.y1 + 2 * r * s * root.cy + s * s * root.y2;
    const dx = 2 * r * (root.cx - root.x1) + 2 * s * (root.x2 - root.cx);
    const dy = 2 * r * (root.cy - root.y1) + 2 * s * (root.y2 - root.cy);
    const length = Math.hypot(dx, dy) || 1;
    const swell = Math.min(1, 0.55 + s * 1.5); // 出はじめは細く、幹になじませる
    const half = (root.width * thickness * swell * (1 - i / steps) ** 0.8) / 2;
    middle.push([x, y]);
    left.push([x - (dy / length) * half, y + (dx / length) * half]);
    right.unshift([x + (dy / length) * half, y - (dx / length) * half]);
  }
  ctx.beginPath();
  for (const [x, y] of [...left, ...right]) ctx.lineTo(x, y);
  ctx.fill();

  // 根のすじ
  ctx.beginPath();
  for (const [x, y] of middle.slice(5, 15)) ctx.lineTo(x, y);
  ctx.stroke();
}

// 幹に巻くしめ縄と、紙垂（しで）
function drawRope(progress) {
  const t = Math.min(1, Math.max(0, (progress - 0.8) / 0.15));
  if (t === 0) return;
  const { x2: x, y2: y, width } = tree.branches[2];
  const half = width * 0.66;
  ctx.globalAlpha = t;

  ctx.fillStyle = '#f6efe0';
  for (const side of [-0.45, 0.45]) {
    const w = width * 0.22;
    const left = x + side * half - w * 0.75;
    const top = y + width * 0.2;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(left + i * w * 0.4, top + i * w * 1.25, w, w * 1.3);
    }
  }

  ctx.strokeStyle = '#c9a868';
  ctx.lineWidth = width * 0.34;
  ctx.beginPath();
  ctx.moveTo(x - half, y);
  ctx.quadraticCurveTo(x, y + width * 0.3, x + half, y);
  ctx.stroke();

  // 縄のより目
  ctx.strokeStyle = '#8b6b4a';
  ctx.lineWidth = width * 0.035;
  for (let i = -3; i <= 3; i++) {
    const px = x + (i / 3.4) * half;
    const py = y + width * 0.15 * (1 - (i / 3.4) ** 2);
    ctx.beginPath();
    ctx.moveTo(px - width * 0.06, py + width * 0.14);
    ctx.lineTo(px + width * 0.06, py - width * 0.14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function draw(progress) {
  const size = canvas.width;
  const ground = size * 0.92;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ddd0b6';
  ctx.fillRect(0, 0, size, size);

  // 地面
  ctx.fillStyle = '#8b6b4a';
  ctx.beginPath();
  ctx.ellipse(view.x, ground + size * 0.024, size * 0.32, size * 0.036, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, ground);
  ctx.lineCap = 'round';
  ctx.fillStyle = '#3d2c20';
  const thickness = 0.35 + 0.65 * progress; // 伸びながら太くなる
  for (const branch of tree.branches) {
    const t = amount(progress, branch);
    if (t > 0) drawBranch(branch, t, thickness);
  }
  ctx.strokeStyle = '#64493470';
  ctx.lineWidth = 0.007;
  for (const root of tree.roots) {
    const t = amount(progress, root);
    if (t > 0) drawRoot(root, t, thickness);
  }
  drawRope(progress);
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
