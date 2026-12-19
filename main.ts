'use strict';

const BLOCKED = 0x40000000;

function compute(buf) {
  const len = buf.length;
  if (len === 0) return -1;

  // ---------- split buffer into lines (byte scan, no string allocs) ----------
  let nl = 0;
  for (let i = 0; i < len; i++) if (buf[i] === 10) nl++;
  const lineCount = (buf[len - 1] === 10) ? nl : nl + 1;

  const ls = new Int32Array(lineCount);
  const le = new Int32Array(lineCount);
  let li = 0;
  let st = 0;
  for (let i = 0; i < len; i++) {
    if (buf[i] === 10) {
      let e = i;
      if (e > st && buf[e - 1] === 13) e--;
      ls[li] = st;
      le[li] = e;
      li++;
      st = i + 1;
    }
  }
  if (st < len) {
    ls[li] = st;
    le[li] = len;
    li++;
  }

  // ---------- trim each line in place, keep non-empty ones ----------
  const rows = new Int32Array(li);
  let rc = 0;
  for (let i = 0; i < li; i++) {
    let a = ls[i];
    let b = le[i];
    while (a < b && (buf[a] === 32 || buf[a] === 9)) a++;
    while (b > a && (buf[b - 1] === 32 || buf[b - 1] === 9)) b--;
    ls[i] = a;
    le[i] = b;
    if (b > a) rows[rc++] = i;
  }
  if (rc === 0) return -1;

  // ---------- optional leading line containing just N ----------
  const f = rows[0];
  let header = true;
  for (let p = ls[f]; p < le[f]; p++) {
    const c = buf[p];
    if (c < 48 || c > 57) {
      header = false;
      break;
    }
  }
  const off = header ? 1 : 0;
  const n = rc - off;
  if (n <= 0) return -1;

  // ---------- padded board: border of 2 blocked rows/cols on every side ----------
  // dist: 0 = unvisited, >0 = distFromS + 1, <0 = -(distFromE + 1), BLOCKED = wall
  const M = n + 4;
  const dist = new Int32Array(M * M);
  dist.fill(BLOCKED);

  let sIdx = -1;
  let eIdx = -1;
  for (let r = 0; r < n; r++) {
    const i = rows[off + r];
    const a = ls[i];
    const rowLen = le[i] - a;
    const base = (r + 2) * M + 2;
    for (let c = 0; c < n; c++) {
      let ch = 35; // '#'
      if (c < rowLen) ch = buf[a + c];
      if (ch !== 35) {
        const idx = base + c;
        dist[idx] = 0;
        if (ch === 83 || ch === 115) sIdx = idx;       // 'S'
        else if (ch === 69 || ch === 101) eIdx = idx;  // 'E'
      }
    }
  }
  if (sIdx < 0 || eIdx < 0) return -1;
  if (sIdx === eIdx) return 0;

  const qcap = n * n;
  const qS = new Uint32Array(qcap);
  const qE = new Uint32Array(qcap);
  let sHead = 0, sTail = 0, eHead = 0, eTail = 0;

  dist[sIdx] = 1;
  qS[sTail++] = sIdx;
  dist[eIdx] = -1;
  qE[eTail++] = eIdx;

  // 8 knight deltas in the padded index space (never leave the array)
  const k0 = 2 * M + 1, k1 = 2 * M - 1, k2 = -2 * M + 1, k3 = -2 * M - 1;
  const k4 = M + 2, k5 = M - 2, k6 = -M + 2, k7 = -M - 2;

  // strict level alternation (provably optimal for bidirectional BFS)
  let side = 0;
  while (sHead < sTail && eHead < eTail) {
    if (side === 0) {
      const end = sTail;
      while (sHead < end) {
        const idx = qS[sHead++];
        const cur = dist[idx];           // = distS(idx) + 1 = distS(neighbour)
        let ni, v;
        ni = idx + k0; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k1; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k2; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k3; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k4; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k5; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k6; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
        ni = idx + k7; v = dist[ni];
        if (v <= 0) { if (v === 0) { dist[ni] = cur + 1; qS[sTail++] = ni; } else return cur - v - 1; }
      }
      side = 1;
    } else {
      const end = eTail;
      while (eHead < end) {
        const idx = qE[eHead++];
        const cur = -dist[idx];          // = distE(idx) + 1 = distE(neighbour)
        let ni, v;
        ni = idx + k0; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k1; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k2; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k3; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k4; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k5; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k6; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
        ni = idx + k7; v = dist[ni];
        if (v >= 0) { if (v === 0) { dist[ni] = -cur - 1; qE[eTail++] = ni; } else if (v !== BLOCKED) return v + cur - 1; }
      }
      side = 0;
    }
  }
  return -1;
}

function run() {
  let buf = null;
  try {
    buf = require('node:fs').readFileSync(0);
  } catch (e) {
    buf = null;
  }
  if (buf !== null) {
    process.stdout.write(String(compute(buf)) + '\n');
    return;
  }
  const chunks = [];
  process.stdin.on('data', function (c) { chunks.push(c); });
  process.stdin.on('end', function () {
    const b = (chunks.length === 1) ? chunks[0] : Buffer.concat(chunks);
    process.stdout.write(String(compute(b)) + '\n');
  });
}

run();
