// ことばを数に変えて、結晶の枝の形を決める。同じことばなら、いつも同じ形になる。

// 文字列から 32bit の種を作る（FNV-1a）
export function seedFrom(word) {
  let hash = 0x811c9dc5;
  for (const char of word.normalize('NFKC')) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// 種から 0 以上 1 未満の数を順に出す（mulberry32）
export function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 枝1本ぶんの線を返す。幹は (0, 0) から (1, 0) へ伸びる。
// 線は { x1, y1, x2, y2, width, start, end }。start と end は伸び始めと伸び終わり（0〜1）
export function growArm(word) {
  const random = randomFrom(seedFrom(word));
  const between = (min, max) => min + (max - min) * random();
  const lines = [{ x1: 0, y1: 0, x2: 1, y2: 0, width: 1, start: 0, end: 0.7 }];

  const angle = Math.PI / 3; // 雪の結晶の枝は 60 度で分かれる
  const count = 4 + Math.floor(random() * 5);
  const peak = between(0.3, 0.7); // 横枝がいちばん長くなる位置
  const spread = between(0.24, 0.42);

  for (let i = 0; i < count; i++) {
    const at = 0.16 + (0.76 * (i + between(0.1, 0.9))) / count;
    const length = Math.min(
      spread * Math.max(0.2, 1 - Math.abs(at - peak) * 1.6) * between(0.7, 1.15),
      at * 0.62, // 隣の枝とぶつからない長さ
    );
    const twigs = length > 0.16 ? 1 + Math.floor(random() * 3) : 0;
    const start = at * 0.7;

    for (const side of [1, -1]) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle) * side;
      lines.push({
        x1: at, y1: 0, x2: at + dx * length, y2: dy * length,
        width: 0.7, start, end: start + 0.2,
      });
      for (let j = 1; j <= twigs; j++) {
        const along = (length * j) / (twigs + 1);
        const twig = (length - along) * 0.5;
        const x = at + dx * along;
        const y = dy * along;
        // 小枝は、幹と平行な向きと、反対側の 60 度の向きに出る
        lines.push({ x1: x, y1: y, x2: x + twig, y2: y, width: 0.45, start: start + 0.1, end: start + 0.3 });
        lines.push({
          x1: x, y1: y, x2: x - dx * twig, y2: y + dy * twig,
          width: 0.45, start: start + 0.1, end: start + 0.3,
        });
      }
    }
  }

  // 中心の六角形。となりの枝の同じ位置と結ぶと閉じる
  for (let i = 0, rings = 1 + Math.floor(random() * 3); i < rings; i++) {
    const r = 0.07 + i * between(0.05, 0.08);
    lines.push({ x1: r, y1: 0, x2: r / 2, y2: r * Math.sin(angle), width: 0.6, start: r, end: r + 0.15 });
  }
  return lines;
}
