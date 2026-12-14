const fs = require('fs');
const f = fs.readdirSync('/input')[0];
const buf = fs.readFileSync('/input/' + f);
let cap = 1024;
while (cap < buf.length / 12) cap <<= 1;
let mask = cap - 1;
let keys = new Float64Array(cap), starts = new Int32Array(cap), lens = new Int32Array(cap), cnts = new Int32Array(cap);
const slots = [];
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
const top = [];
for (let k = 0; k < slots.length; k++) {
  const sl = slots[k], c = cnts[sl];
  if (top.length === 10) {
    const last = top[9], lc = cnts[last];
    if (c < lc || (c === lc && cmpWord(sl, last) >= 0)) continue;
  }
  let j = top.length < 10 ? top.length : 9;
  while (j > 0) {
    const o = top[j - 1], oc = cnts[o];
    if (oc > c || (oc === c && cmpWord(o, sl) < 0)) break;
    j--;
  }
  top.splice(j, 0, sl);
  if (top.length > 10) top.length = 10;
}
let rows = top.map(sl => [word(sl), cnts[sl]]);
rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
fs.writeFileSync('/output/' + f.slice(0, -2) + 'out',
  rows.map(r => r[0] + ' ' + r[1]).join('\n'));
// open-addressing hash (base27 short-word keys), byte scan, no token strings
// grind3: presize cap/12 + fixed top-10 selection, cold suite median +9%
