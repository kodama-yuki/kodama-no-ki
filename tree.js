// ことばを数に変えて、木の形と葉の色を決める。同じことばなら、いつも同じ木になる。

// 葉の色。土、苔、枯れ葉、木の実から
const LEAVES = [
  ['#4a5530', '#66713c', '#838a4e'], // 苔
  ['#6b6a2f', '#8f8437', '#b09a4a'], // 若い枯れ葉
  ['#8a4f2a', '#a9683a', '#c08a52'], // 赤土
  ['#5a4a35', '#7a6242', '#9a8159'], // どんぐり
  ['#3f4a38', '#5b6549', '#a5673a'], // 常緑に、ひとつまみの紅葉
];

// 文字列から 32bit の種を作る（FNV-1a）
function seedFrom(word) {
  let hash = 0x811c9dc5;
  for (const char of word.normalize('NFKC')) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// 種から 0 以上 1 未満の数を順に出す（mulberry32）
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 木1本ぶんの枝と葉と根を返す。根元が (0, 0) で、上がマイナス。
// start と end は、伸び始めと伸び終わり（0〜1）
export function growTree(word) {
  const random = randomFrom(seedFrom(word));
  const between = (min, max) => min + (max - min) * random();

  const colors = LEAVES[Math.floor(random() * LEAVES.length)];
  const depth = 6 + Math.floor(random() * 2);
  const spread = between(0.32, 0.6); // 枝の開きぐあい
  const shrink = between(0.74, 0.82); // 次の枝がどれだけ短くなるか
  const leafSize = between(0.022, 0.036);
  const leafShape = between(0.45, 0.9); // 1 に近いほど丸い葉
  const branches = [];
  const leaves = [];
  const roots = [];

  function addLeaves(x, y, count, start) {
    for (let i = 0; i < count; i++) {
      const angle = between(0, Math.PI * 2);
      const away = between(0, 0.09);
      const begin = Math.min(0.88, start + between(0, 0.12));
      leaves.push({
        x: x + Math.cos(angle) * away,
        y: y + Math.sin(angle) * away,
        size: leafSize * between(0.6, 1.2),
        shape: leafShape,
        angle: between(0, Math.PI),
        color: colors[Math.floor(random() * colors.length)],
        start: begin,
        end: begin + 0.12,
      });
    }
  }

  function addBranch(x, y, angle, length, width, level) {
    const parts = 4;
    const start = (level / (depth + 1)) * 0.75;
    const span = 0.75 / (depth + 1);
    const tip = width * 0.66;
    for (let i = 0; i < parts; i++) {
      angle += between(-0.13, 0.13);
      angle += (-Math.PI / 2 - angle) * 0.04; // 光のある上へ、少しずつ向く
      const nextX = x + (Math.cos(angle) * length) / parts;
      const nextY = y + (Math.sin(angle) * length) / parts;
      branches.push({
        x1: x, y1: y, x2: nextX, y2: nextY,
        width: width + (tip - width) * (i / parts),
        width2: width + (tip - width) * ((i + 1) / parts),
        start: start + (span * i) / parts,
        end: start + (span * (i + 1)) / parts,
      });
      x = nextX;
      y = nextY;
    }
    if (level >= depth - 1) addLeaves(x, y, 5, start + span);
    if (level === depth) return;

    const forks = random() < 0.22 ? 3 : 2;
    for (let i = 0; i < forks; i++) {
      const side = (i / (forks - 1)) * 2 - 1;
      addBranch(
        x, y,
        angle + side * spread * between(0.65, 1.25),
        length * shrink * between(0.85, 1.1),
        tip * (forks === 3 ? 0.74 : 0.82),
        level + 1,
      );
    }
  }

  // 幹の裾から地面をはう根。side は -1 が左、1 が右、0 が手前
  function addRoots() {
    const count = 6 + Math.floor(random() * 3);
    const { x2: trunkX, y2: trunkY } = branches[1]; // 根が幹から分かれはじめる高さ
    for (let i = 0; i < count; i++) {
      const side = Math.max(-1, Math.min(1, (i / (count - 1)) * 2 - 1 + between(-0.1, 0.1)));
      const front = 1 - Math.abs(side);
      const reach = side * between(0.36, 0.56);
      const root = {
        x1: trunkX + side * 0.034, y1: trunkY + front * 0.08,
        cx: side * 0.1, cy: 0.01 + front * 0.03,
        x2: reach, y2: 0.035 + front * 0.075 + between(-0.01, 0.015),
        width: between(0.07, 0.088), start: 0.05, end: 0.6, front,
      };
      roots.push(root);
      if (random() < 0.7) {
        // 途中で分かれる細い根
        const x = root.x1 * 0.2 + root.cx * 0.5 + root.x2 * 0.3;
        const y = root.y1 * 0.2 + root.cy * 0.5 + root.y2 * 0.3;
        roots.push({
          x1: x, y1: y, cx: x + reach * 0.25, cy: y + 0.05,
          x2: x + reach * between(0.4, 0.6), y2: root.y2 + between(0.025, 0.045),
          width: root.width * 0.4, start: 0.35, end: 0.7, front,
        });
      }
    }
    roots.sort((a, b) => a.front - b.front); // 奥から手前へ重ねる
  }

  addBranch(0, 0, -Math.PI / 2, 0.62, 0.16, 0);
  addRoots();
  return { branches, leaves, roots };
}
