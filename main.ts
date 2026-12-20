import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Knight Moves Sprint: fewest knight moves S -> E on an N x N board.
// Hybrid solver, v2 after round-1 blind judging: bucket A* (knight-distance
// heuristic, f steps by 0 or 2, so two stacks replace a heap) on sparse
// boards, bidirectional BFS on dense-wall boards, closed-form distance on
// open boards. Wall density is sampled from 8 rows to pick the engine.
// Graded runs: read the only file in /input, write /output/<id>.out.
// Local runs without /input fall back to stdin -> stdout.

function heur(dx, dy) {
  if (dx < dy) { const t = dx; dx = dy; dy = t; }
  if (dx === 0 && dy === 0) return 0;
  if (dx === 1 && dy === 0) return 3;
  if (dx === 2 && dy === 2) return 4;
  const d = Math.max((dx + 1) >> 1, ((dx + dy + 2) / 3) | 0);
  return d + ((d + dx + dy) & 1);
}

function solve(buf) {
  const nl = buf.indexOf(10);
  const cr = nl > 0 && buf[nl - 1] === 13 ? 1 : 0;
  const header = buf[0] >= 48 && buf[0] <= 57;
  const n = header ? Number(buf.toString('ascii', 0, nl - cr)) : nl - cr;
  if (n <= 0) return -1;
  const offset = header ? nl + 1 : 0;
  const rowSize = n + 1 + cr;
  const sPos = buf.indexOf(83, offset) - offset;
  const ePos = buf.indexOf(69, offset) - offset;
  if (sPos < 0 || ePos < 0) return -1;
  const sy = (sPos / rowSize) | 0, sx = sPos - sy * rowSize;
  const ey = (ePos / rowSize) | 0, ex = ePos - ey * rowSize;

  if (n >= 8 && buf.indexOf(35, offset) === -1) {
    const dx = Math.abs(sx - ex), dy = Math.abs(sy - ey);
    if (dx === 1 && dy === 1) {
      const last = n - 1;
      if (((sx === 0 || sx === last) && (sy === 0 || sy === last)) ||
          ((ex === 0 || ex === last) && (ey === 0 || ey === last))) return 4;
    }
    return heur(dx, dy);
  }

  // Padded board: 2-cell border kills boundary checks.
  const W = n + 4, W2 = W + W;
  const board = new Uint8Array(W * W);
  let src = offset, dst = W2 + 2;
  for (let y = 0; y < n; y++) {
    board.set(buf.subarray(src, src + n), dst);
    src += rowSize; dst += W;
  }
  const start = (sy + 2) * W + sx + 2;
  const target = (ey + 2) * W + ex + 2;
  board[start] = 46; board[target] = 46;
  const m = [-W2 - 1, -W2 + 1, -W - 2, -W + 2, W - 2, W + 2, W2 - 1, W2 + 1];

  // Sample wall density: dense boards favour bidirectional BFS.
  let dense = false;
  if (n >= 64) {
    let walls = 0, total = 0;
    for (let i = 0; i < 8; i++) {
      const y = ((n * i) / 8) | 0;
      const row = buf.subarray(offset + y * rowSize, offset + y * rowSize + n);
      for (let x = 0; x < n; x += 4) { total++; if (row[x] === 35) walls++; }
    }
    dense = walls / total > 0.35;
  }

  if (dense) {
    board[start] = 1; board[target] = 2;
    const cap = n * n;
    const q = new Int32Array(cap);
    q[0] = start; q[cap - 1] = target;
    let aH = 0, aT = 1, bH = cap - 1, bT = cap - 2, dist = 0;
    while (aH < aT && bH > bT) {
      const fwd = aT - aH <= bH - bT;
      const mark = fwd ? 1 : 2, other = 3 - mark, step = fwd ? 1 : -1;
      let head = fwd ? aH : bH, tail = fwd ? aT : bT;
      const end = tail;
      dist++;
      while (head !== end) {
        const p = q[head]; head += step;
        for (let k = 0; k < 8; k++) {
          const nx = p + m[k], c = board[nx];
          if (c === other) return dist;
          if (c === 46) { board[nx] = mark; q[tail] = nx; tail += step; }
        }
      }
      if (fwd) { aH = head; aT = tail; } else { bH = head; bT = tail; }
    }
    return -1;
  }

  // Bucket A*: f = g + h advances by 0 or 2 per move.
  const gScore = new Int32Array(W * W).fill(-1);
  gScore[start] = 0;
  let cur = new Int32Array(1024), nxt = new Int32Array(1024);
  let curLen = 0, nxtLen = 0;
  cur[curLen++] = start;
  let f = heur(Math.abs(sx - ex), Math.abs(sy - ey));
  const dyOf = [-2, -2, -1, -1, 1, 1, 2, 2];
  const dxOf = [-1, 1, -2, 2, -2, 2, -1, 1];

  while (curLen > 0 || nxtLen > 0) {
    while (curLen > 0) {
      const p = cur[--curLen];
      const g = gScore[p];
      if (p === target) return g;
      const py = (p / W) | 0, px = p - py * W;
      const ng = g + 1;
      for (let k = 0; k < 8; k++) {
        const np = p + m[k];
        if (board[np] !== 46) continue;
        if (gScore[np] !== -1 && gScore[np] <= ng) continue;
        gScore[np] = ng;
        const nf = ng + heur(Math.abs(px + dxOf[k] - 2 - ex), Math.abs(py + dyOf[k] - 2 - ey));
        if (nf === f) {
          if (curLen === cur.length) { const b = new Int32Array(curLen * 2); b.set(cur); cur = b; }
          cur[curLen++] = np;
        } else {
          if (nxtLen === nxt.length) { const b = new Int32Array(nxtLen * 2); b.set(nxt); nxt = b; }
          nxt[nxtLen++] = np;
        }
      }
    }
    const t = cur; cur = nxt; nxt = t;
    curLen = nxtLen; nxtLen = 0;
    f += 2;
  }
  return -1;
}

let graded = false;
try {
  const files = readdirSync('/input').filter((f) => f.endsWith('.in'));
  if (files.length > 0) {
    const name = files[0];
    const ans = solve(readFileSync('/input/' + name));
    writeFileSync('/output/' + name.slice(0, -3) + '.out', String(ans) + '\n');
    graded = true;
  }
} catch (e) {
  graded = false;
}
if (!graded) {
  process.stdout.write(String(solve(readFileSync(0))) + '\n');
}
