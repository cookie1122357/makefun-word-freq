const fs = require('fs');
const f = fs.readdirSync('/input')[0];
const buf = fs.readFileSync('/input/' + f);
let cap = 1024;
while (cap < buf.length / 24) cap <<= 1;
let mask = cap - 1;
let keys = new Float64Array(cap), starts = new Int32Array(cap), lens = new Int32Array(cap), cnts = new Int32Array(cap);
const slots = [];
function hashAt(s, len) {
  let h = 2166136261;
  for (let j = 0; j < len; j++) { h ^= buf[s + j]; h = Math.imul(h, 16777619); }
  return h;
}
function grow() {
  const ok = keys, os = starts, ol = lens, oc = cnts;
  cap <<= 1; mask = cap - 1;
  keys = new Float64Array(cap); starts = new Int32Array(cap); lens = new Int32Array(cap); cnts = new Int32Array(cap);
  for (let k = 0; k < slots.length; k++) {
    const o = slots[k], key = ok[o];
    let slot = Math.imul(key | 0, 2654435761) & mask;
    while (cnts[slot]) slot = (slot + 1) & mask;
    keys[slot] = key; starts[slot] = os[o]; lens[slot] = ol[o]; cnts[slot] = oc[o]; slots[k] = slot;
  }
}
let i = 0;
const n = buf.length;
while (i < n) {
  while (i < n && (buf[i] < 97 || buf[i] > 122)) i++;
  if (i >= n) break;
  const s = i;
  let code = 0;
  while (i < n && i - s < 11) {
    const c = buf[i];
    if (c < 97 || c > 122) break;
    code = code * 27 + (c - 96); i++;
  }
  let key = code;
  if (i < n && buf[i] >= 97 && buf[i] <= 122) {
    let h = code | 0;
    while (i < n) {
      const c = buf[i];
      if (c < 97 || c > 122) break;
      h = (Math.imul(h, 31) + c) | 0; i++;
    }
    key = -h - 1;
  }
  const len = i - s;
  let slot = Math.imul(key | 0, 2654435761) & mask;
  for (;;) {
    if (!cnts[slot]) {
      keys[slot] = key; starts[slot] = s; lens[slot] = len; cnts[slot] = 1; slots.push(slot);
      if (slots.length * 8 > cap * 7) grow();
      break;
    }
    if (keys[slot] === key) {
      if (len <= 11) { cnts[slot]++; break; }
      if (lens[slot] === len) {
        const st = starts[slot];
        if (buf.compare(buf, s, i, st, st + len) === 0) { cnts[slot]++; break; }
      }
    }
    slot = (slot + 1) & mask;
  }
}
function word(sl) { return buf.toString('latin1', starts[sl], starts[sl] + lens[sl]); }
function cmpWord(a, b) {
  const sa = starts[a], sb = starts[b], la = lens[a], lb = lens[b];
  const m = la < lb ? la : lb;
  for (let j = 0; j < m; j++) { const d = buf[sa + j] - buf[sb + j]; if (d) return d; }
  return la - lb;
}
let rows;
if (slots.length <= 10) {
  rows = slots.map(sl => [word(sl), cnts[sl]]);
} else {
  let lo = 0, hi = slots.length - 1;
  const K = 9;
  while (lo < hi) {
    const piv = cnts[slots[(lo + hi) >> 1]];
    let a = lo, b = hi;
    while (a <= b) {
      while (cnts[slots[a]] > piv) a++;
      while (cnts[slots[b]] < piv) b--;
      if (a <= b) { const t = slots[a]; slots[a] = slots[b]; slots[b] = t; a++; b--; }
    }
    if (K <= b) hi = b; else if (K >= a) lo = a; else break;
  }
  const thr = cnts[slots[K]];
  const hiPart = [], tie = [];
  for (const sl of slots) {
    if (cnts[sl] > thr) hiPart.push(sl);
    else if (cnts[sl] === thr) tie.push(sl);
  }
  const need = 10 - hiPart.length;
  if (tie.length > need) {
    let lo2 = 0, hi2 = tie.length - 1;
    const K2 = need - 1;
    while (lo2 < hi2) {
      const piv = tie[(lo2 + hi2) >> 1];
      let a = lo2, b = hi2;
      while (a <= b) {
        while (cmpWord(tie[a], piv) < 0) a++;
        while (cmpWord(tie[b], piv) > 0) b--;
        if (a <= b) { const t = tie[a]; tie[a] = tie[b]; tie[b] = t; a++; b--; }
      }
      if (K2 <= b) hi2 = b; else if (K2 >= a) lo2 = a; else break;
    }
    tie.length = need;
  }
  rows = hiPart.concat(tie).map(sl => [word(sl), cnts[sl]]);
}
rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
fs.writeFileSync('/output/' + f.slice(0, -2) + 'out',
  rows.map(r => r[0] + ' ' + r[1]).join('\n'));
// open-addressing hash (base27 short-word keys) + quickselect top-10
// grind2: pure -6%..-14% vs submitted version
