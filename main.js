import { growArm } from './crystal.js';

const canvas = document.querySelector('#snow');
const ctx = canvas.getContext('2d');
const form = document.querySelector('#form');
const input = document.querySelector('#word');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const DURATION = 2400;

let word = '';
let arm = [];
let frame = 0;

function draw(progress) {
  const size = canvas.width;
  const radius = size * 0.45;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101b33';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#eef5ff';
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.setTransform(1, 0, 0, 1, size / 2, size / 2);
    ctx.rotate((Math.PI / 3) * i - Math.PI / 2);
    for (const line of arm) {
      const t = Math.min(1, (progress - line.start) / (line.end - line.start));
      if (t <= 0) continue;
      ctx.lineWidth = line.width * size * 0.009;
      ctx.beginPath();
      ctx.moveTo(line.x1 * radius, line.y1 * radius);
      ctx.lineTo(
        (line.x1 + (line.x2 - line.x1) * t) * radius,
        (line.y1 + (line.y2 - line.y1) * t) * radius,
      );
      ctx.stroke();
    }
  }
}

function grow(next) {
  word = next;
  arm = growArm(word);
  canvas.setAttribute('aria-label', `「${word}」の雪の結晶`);
  cancelAnimationFrame(frame);
  if (still.matches) {
    draw(1);
    return;
  }
  const began = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, now - began) / DURATION);
    draw(1 - (1 - t) ** 2);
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
    link.download = `${word.replace(/[\\/:*?"<>|]/g, '_')}の雪.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
});

grow(input.value);
