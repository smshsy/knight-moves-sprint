import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Knight Moves Sprint: fewest knight moves S -> E on an N x N board.
// Graded runs: read the only file in /input, write the answer to /output/<id>.out.
// Local runs without /input fall back to stdin -> stdout.

function solve(buf) {
  // First line is N in plain digits; then N lines of N chars, LF terminated.
  let p = 0;
  let n = 0;
  while (p < buf.length && buf[p] >= 48 && buf[p] <= 57) {
    n = n * 10 + (buf[p] - 48);
    p++;
  }
  if (n <= 0) return -1;
  while (p < buf.length && buf[p] !== 10) p++;
  p++; // skip LF; board starts here, each row is n chars + LF

  // Padded board: 2 blocked cells on every side, so knight deltas in
  // index space never leave the array and need no bounds checks.
  // dist: 0 unvisited, >0 = distFromS + 1, <0 = -(distFromE + 1), WALL blocked.
  const WALL = 0x40000000;
  const M = n + 4;
  const dist = new Int32Array(M * M);
  dist.fill(WALL);

  let sIdx = -1;
  let eIdx = -1;
  const stride = n + 1;
  for (let r = 0; r < n; r++) {
    const rowOff = p + r * stride;
    const base = (r + 2) * M + 2;
    for (let c = 0; c < n; c++) {
      const ch = buf[rowOff + c];
      if (ch !== 35) { // not '#'
        const idx = base + c;
        dist[idx] = 0;
        if (ch === 83) sIdx = idx;      // 'S'
        else if (ch === 69) eIdx = idx; // 'E'
      }
    }
  }
  if (sIdx < 0 || eIdx < 0) return -1;

  const qS = new Uint32Array(n * n);
  const qE = new Uint32Array(n * n);
  let sHead = 0, sTail = 0, eHead = 0, eTail = 0;
  dist[sIdx] = 1;
  qS[sTail++] = sIdx;
  dist[eIdx] = -1;
  qE[eTail++] = eIdx;

  const d0 = 2 * M + 1, d1 = 2 * M - 1, d2 = -2 * M + 1, d3 = -2 * M - 1;
  const d4 = M + 2, d5 = M - 2, d6 = -M + 2, d7 = -M - 2;

  // Bidirectional BFS, strict level alternation: the first meeting
  // edge found gives the optimal distance.
  let fromS = true;
  while (sHead < sTail && eHead < eTail) {
    if (fromS) {
      const end = sTail;
      while (sHead < end) {
        const idx = qS[sHead++];
        const cur = dist[idx]; // distS(idx) + 1; neighbour distS = cur
        let ni, v;
        ni = idx + d0; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d1; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d2; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d3; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d4; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d5; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d6; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
        ni = idx + d7; v = dist[ni];
        if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else if (v < 0) return cur - v - 1;
      }
    } else {
      const end = eTail;
      while (eHead < end) {
        const idx = qE[eHead++];
        const cur = -dist[idx]; // distE(idx) + 1; neighbour distE = cur
        let ni, v;
        ni = idx + d0; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d1; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d2; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d3; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d4; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d5; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d6; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
        ni = idx + d7; v = dist[ni];
        if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v > 0 && v !== WALL) return v + cur - 1;
      }
    }
    fromS = !fromS;
  }
  return -1;
}

// Entry point: graded mode reads /input/<id>.in and writes /output/<id>.out.
// Anything else (local testing) reads stdin and writes stdout.
let graded = false;
try {
  const files = readdirSync('/input').filter((f) => f.endsWith('.in'));
  if (files.length > 0) {
    const name = files[0];
    const buf = readFileSync('/input/' + name);
    const ans = solve(buf);
    writeFileSync('/output/' + name.slice(0, -3) + '.out', String(ans) + '\n');
    graded = true;
  }
} catch (e) {
  graded = false;
}
if (!graded) {
  const buf = readFileSync(0);
  process.stdout.write(String(solve(buf)) + '\n');
}
