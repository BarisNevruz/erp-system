/* 3B KATIDAN LEVHA ÇIKARMA + SolidWorks (.sldprt) görüntü verisi okuma */
import { V } from "./motor.js";
const { sub, add, mul, dot, cross, len, nrm } = V;

/** govde: {ad, yuz:[Float32Array | number[]]} her yüz: düz üçgen listesi (9 sayı/üçgen, mm) → levhalar */
export function levhalaraAyir(govde, gi) {
  const Y = govde.yuz.map((T) => {
    let A = 0, N = [0, 0, 0], duz = true, ns = [];
    for (let i = 0; i < T.length; i += 9) { const a = [T[i], T[i + 1], T[i + 2]], b = [T[i + 3], T[i + 4], T[i + 5]], c = [T[i + 6], T[i + 7], T[i + 8]], n = cross(sub(b, a), sub(c, a)), l = len(n); if (l < 1e-9) continue; A += l / 2; N = add(N, n); ns.push([mul(n, 1 / l), l / 2, mul(add(add(a, b), c), 1 / 3)]); }
    const n = nrm(N); duz = ns.every(([m, l]) => dot(m, n) > 0.9995 || l < 1e-3 * A);
    return { T, A, n, duz, ns, d: ns.length ? ns.reduce((s, x) => s + dot(x[2], n) * x[1], 0) / A : 0 };
  }).filter((y) => y.A > 1);
  // aynı düzlemdeki yüzleri birleştir
  const D = []; for (const y of Y.filter((y) => y.duz)) { const g = D.find((g) => dot(g.n, y.n) > 0.9999 && Math.abs(g.d - y.d) < 0.02); if (g) { g.A += y.A; g.T = [...g.T, ...y.T]; } else D.push({ n: y.n, d: y.d, A: y.A, T: [...y.T] }); }
  const P = [], kul = new Set();
  const cerceve = (y) => {
    const say = new Map(), nk = (p) => p.map((v) => Math.round(v * 50)).join(), pt = new Map();
    for (let i = 0; i < y.T.length; i += 9) { const q = [0, 3, 6].map((k) => [y.T[i + k], y.T[i + k + 1], y.T[i + k + 2]]), s = q.map(nk); s.forEach((x, k) => pt.set(x, q[k])); for (let k = 0; k < 3; k++) { const a = s[k], b = s[(k + 1) % 3]; if (a === b) continue; const g = b + "|" + a; if (say.has(g)) say.delete(g); else say.set(a + "|" + b, 1); } }
    const son = new Map(); for (const k of say.keys()) { const [a, b] = k.split("|"); (son.get(a) || son.set(a, []).get(a)).push(b); }
    const hal = []; while (son.size) { const bas = son.keys().next().value; let x = bas; const h = []; for (let g = 0; g < 20000; g++) { const l = son.get(x); if (!l) break; const y2 = l.pop(); if (!l.length) son.delete(x); h.push(pt.get(x)); x = y2; if (x === bas) break; } if (h.length > 2) hal.push(h); }
    return hal;
  };
  const sadele = (h) => { let d = true, r = h; while (d && r.length > 3) { d = false; for (let i = 0; i < r.length; i++) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], x = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(x) < 1e-3 * Math.hypot(c[0] - a[0], c[1] - a[1]) * 10 + 1e-6) { r = r.filter((_, j) => j !== i); d = true; break; } } } return r; };
  D.sort((a, b) => b.A - a.A);
  for (const f of D) {
    if (kul.has(f)) continue;
    const hal = cerceve(f); if (!hal.length) continue;
    let en = null; for (const h of hal) h.forEach((p, i) => { const e = sub(h[(i + 1) % h.length], p), l = len(e); if (!en || l > en.l + 1e-3) en = { l, e }; });
    const u = nrm(en.e), v = cross(f.n, u); let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; for (const p of hal.flat()) { const a = dot(p, u), b = dot(p, v); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const W = a1 - a0, H = b1 - b0, icT = (g, p) => { for (let i = 0; i < g.T.length; i += 9) { const q = [0, 3, 6].map((k) => [dot([g.T[i + k], g.T[i + k + 1], g.T[i + k + 2]], u), dot([g.T[i + k], g.T[i + k + 1], g.T[i + k + 2]], v)]); const s = (x, y, z) => (x[0] - z[0]) * (y[1] - z[1]) - (y[0] - z[0]) * (x[1] - z[1]); const d1 = s(p, q[0], q[1]), d2 = s(p, q[1], q[2]), d3 = s(p, q[2], q[0]); if (!((d1 < -1e-6 || d2 < -1e-6 || d3 < -1e-6) && (d1 > 1e-6 || d2 > 1e-6 || d3 > 1e-6))) return true; } return false; };
    // karşı yüzler: malzeme içeride, en yakını kalınlığı verir
    const ornek = []; const N = 9; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = [a0 + (W * (i + 0.5)) / N, b0 + (H * (j + 0.5)) / N]; if (icT(f, p)) ornek.push(p); }
    if (!ornek.length) continue;
    const kalin = ornek.map((p) => { let m = null; for (const g of D) if (dot(g.n, f.n) < -0.9998) { const t = f.d + g.d; if (t > 0.3 && (!m || t < m.t) && icT(g, p)) m = { t, g }; } return m; });
    const say = new Map(); for (const k of kalin) if (k) { const t = k.t.toFixed(1); say.set(t, (say.get(t) || 0) + 1); }
    const sec = [...say].sort((x, y) => y[1] - x[1])[0]; if (!sec || sec[1] < 0.3 * ornek.length) continue;
    const t = +sec[0], enK = (2 * f.A) / Math.max(W, 1) / 2; // ortalama genişlik
    if (t > 0.55 * Math.min(enK, H, W)) continue;
    // Kullanılan karşı yüzler ikinci kez levha olmasın
    for (const g of D) if (dot(g.n, f.n) < -0.9998 && Math.abs(f.d + g.d - t) < 0.06) kul.add(g); kul.add(f);
    const o3 = add(add(mul(u, a0), mul(v, b0)), mul(f.n, f.d - t / 2)), poly = hal.map((h) => sadele(h.map((p) => [dot(p, u) - a0, dot(p, v) - b0]))).filter((h) => alanH(h) > 60).sort((x, y) => alanH(y) - alanH(x));
    if (!poly.length) continue;
    const dol = poly.reduce((s, h, i) => s + (i ? -1 : 1) * alanH(h), 0);
    P.push({ ad: "", govde: gi, o: o3, u, v, W, H, t, ...(dol < 0.995 * W * H ? { poly } : {}) });
  }
  // boru: aynı eksende dış ve iç silindir
  const S = []; for (const y of Y.filter((y) => !y.duz && y.ns.length > 1)) {
    let ek = null; const n0 = y.ns[0][0]; for (const [n] of y.ns) { const c = cross(n0, n); if (len(c) > 0.2) { ek = nrm(c); break; } } if (!ek || y.ns.some(([n, a]) => Math.abs(dot(n, ek)) > 0.02 && a > 0.01)) continue;
    // merkez: normaller eksende kesişir (en küçük kareler)
    const e1 = nrm(sub(n0, mul(ek, dot(n0, ek)))), e2 = cross(ek, e1); let M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0]; const pts = []; for (let i = 0; i < y.T.length; i += 3) pts.push([y.T[i], y.T[i + 1], y.T[i + 2]]);
    for (const p of pts) { const x = dot(p, e1), z = dot(p, e2), r = [x, z, 1], w = x * x + z * z; for (let a = 0; a < 3; a++) { g[a] += r[a] * w; for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b]; } }
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), dd = det(M); if (Math.abs(dd) < 1e-9) continue; const s = [0, 1, 2].map((k) => det(M.map((r, i) => r.map((v, j) => (j === k ? g[i] : v)))) / dd), cx = s[0] / 2, cz = s[1] / 2, R = Math.sqrt(Math.max(0, s[2] + cx * cx + cz * cz));
    if (pts.some((p) => Math.abs(Math.hypot(dot(p, e1) - cx, dot(p, e2) - cz) - R) > 0.03 * R + 0.05)) continue;
    const mer = add(mul(e1, cx), mul(e2, cz)), mer0 = sub(mer, mul(ek, dot(mer, ek))), z = pts.map((p) => dot(p, ek)), nn = y.ns[0], dis = dot(nn[0], sub(nn[2], mer0)) - 0 > 0;
    let ek2 = ek, s0 = Math.min(...z), s1 = Math.max(...z); if (ek[0] + ek[1] * 1.01 + ek[2] * 1.02 < 0) { ek2 = mul(ek, -1); [s0, s1] = [-s1, -s0]; }
    S.push({ ek: ek2, mer: mer0, R, s0, s1, dis, A: y.A });
  }
  const birle = []; for (const s of S) { const g = birle.find((g) => g.dis === s.dis && Math.abs(dot(g.ek, s.ek)) > 0.9999 && len(sub(g.mer, s.mer)) < 0.3 && Math.abs(g.R - s.R) < 0.1); if (g) { g.A += s.A; g.s0 = Math.min(g.s0, s.s0); g.s1 = Math.max(g.s1, s.s1); } else birle.push({ ...s }); }
  for (const d of birle.filter((s) => s.dis)) { const i = birle.filter((s) => !s.dis && Math.abs(dot(s.ek, d.ek)) > 0.9999 && len(sub(s.mer, d.mer)) < 0.5 && s.R < d.R).sort((a, b) => b.R - a.R)[0]; const L = d.s1 - d.s0; if (!i || d.A < 0.8 * 2 * Math.PI * d.R * L || d.R - i.R > 0.4 * d.R || L < 4) continue; P.push(...boruLevha(d.mer, d.ek, d.s0, d.s1, d.R, d.R - i.R, gi)); }
  if (!P.length) { // levha bulunamadı: kutu olarak al
    const q = []; for (const T of govde.yuz) for (let i = 0; i < T.length; i += 3) q.push([T[i], T[i + 1], T[i + 2]]); if (!q.length) return []; const E = D[0] ? (() => { const n = D[0].n, u = nrm(Math.abs(n[0]) < 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])); return [n, u, cross(n, u)]; })() : [[0, 0, 1], [1, 0, 0], [0, 1, 0]];
    const s = E.map((e) => { const x = q.map((p) => dot(p, e)); return [Math.min(...x), Math.max(...x)]; }), b = s.map(([a, c]) => c - a), k = b.indexOf(Math.min(...b)), [i, j] = [0, 1, 2].filter((x) => x !== k); if (b[k] < 0.3) return [];
    const u = E[i], n = E[k]; let v = E[j]; if (dot(cross(u, v), n) < 0) { /* yön önemsiz */ } return [{ ad: "", govde: gi, kutu: true, o: add(add(mul(u, s[i][0]), mul(v, s[j][0])), mul(n, (s[k][0] + s[k][1]) / 2)), u, v, W: b[i], H: b[j], t: b[k] }];
  }
  return P;
}
const alanH = (h) => { let a = 0; h.forEach((q, i) => { const s = h[(i + 1) % h.length]; a += q[0] * s[1] - s[0] * q[1]; }); return Math.abs(a / 2); };
export function boruLevha(mer, ek, s0, s1, R, t, govde) {
  const N = 16, Rm = R - t / 2, e1 = nrm(Math.abs(ek[0]) < 0.9 ? cross(ek, [1, 0, 0]) : cross(ek, [0, 1, 0])), e2 = cross(ek, e1), P = [];
  for (let i = 0; i < N; i++) { const p = (k) => { const a = (2 * Math.PI * k) / N; return add(mer, add(mul(e1, Rm * Math.cos(a)), mul(e2, Rm * Math.sin(a)))); }, a = p(i), b = p(i + 1), v = nrm(sub(b, a)); P.push({ ad: "", govde, boru: { mer, ek, R, i, N }, o: add(a, mul(ek, s1)), u: mul(ek, -1), v, W: s1 - s0, H: len(sub(b, a)), t }); }
  return P;
}

/* ---- .SLDPRT / .SLDASM: sıkıştırılmış akışlar (adları 4 bit kaydırılmış) ---- */
export async function solidworksOku(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.length), ak = [];
  if (b[0] === 0xd0 && b[1] === 0xcf) return { eski: true };
  for (let i = 0; i < b.length - 30; i++) {
    if (b[i] !== 0x14 || b[i + 1] !== 0 || b[i + 2] !== 6 || b[i + 3] !== 0 || b[i + 4] !== 8 || b[i + 5] !== 0) continue;
    const cs = dv.getUint32(i + 14, true), us = dv.getUint32(i + 18, true), nl = dv.getUint32(i + 22, true); if (nl > 200 || cs > b.length || us > 4e8 || i + 26 + nl + cs > b.length) continue;
    let ad = ""; for (let k = 0; k < nl; k++) { const c = b[i + 26 + k]; ad += String.fromCharCode(((c << 4) | (c >> 4)) & 255); }
    if (/^(PreviewPNG|Contents\/DisplayLists)/.test(ad)) ak.push({ ad, us, v: b.subarray(i + 26 + nl, i + 26 + nl + cs) });
  }
  const ac = async (x) => { try { const s = new Response(new Blob([x.v]).stream().pipeThrough(new DecompressionStream("deflate-raw"))); const d = new Uint8Array(await s.arrayBuffer()); return d.length === x.us ? d : null; } catch { return null; } };
  let png = null, yuz = []; for (const x of ak) { const d = await ac(x); if (!d) continue; if (x.ad === "PreviewPNG" && d[0] === 0x89) png = d; else if (x.ad.includes("DisplayLists")) { const y = gosterim(d); if (y.length > yuz.length) yuz = y; } }
  return { png, yuz };
}
/** Görüntü listesindeki yüzler: [şerit sayısı ve boyları][12,100,2,n,noktalar][12,100,2,n,normaller] ; metre */
function gosterim(d) {
  const dv = new DataView(d.buffer, d.byteOffset, d.length), u = (o) => dv.getUint32(o, true), Y = [];
  for (let i = 24; i < d.length - 40; i++) {
    if (d[i] !== 12 || d[i + 4] !== 100 || d[i + 8] !== 2 || u(i) !== 12 || u(i + 4) !== 100 || u(i + 8) !== 2) continue;
    const n = u(i + 12), s = i + 16, e = s + 12 * n; if (n < 3 || n > 5e6 || e + 16 > d.length || u(e) !== 12 || u(e + 4) !== 100 || u(e + 12) !== n) continue;
    let k = i - 4, top = 0; const L = []; while (k > 0 && top < n && L.length < n) { const q = u(k); if (q < 3 || q > n) break; L.unshift(q); top += q; k -= 4; } if (top !== n) { i = e; continue; }
    const p = (j) => [0, 4, 8].map((c) => dv.getFloat32(s + 12 * j + c, true) * 1000), nr = (j) => [0, 4, 8].map((c) => dv.getFloat32(e + 16 + 12 * j + c, true)), T = []; let b = 0;
    for (const q of L) { for (let j = 0; j < q - 2; j++) { let a = b + j, c = b + j + 1, f = b + j + 2; const x = p(a), y = p(c), z = p(f), m = cross(sub(y, x), sub(z, x)); if (len(m) < 1e-9) continue; const o = add(add(nr(a), nr(c)), nr(f)); dot(m, o) >= 0 ? T.push(...x, ...y, ...z) : T.push(...x, ...z, ...y); } b += q; }
    if (T.length) Y.push(T); i = e + 16 + 12 * n - 1;
  }
  return Y;
}
/** Yüzleri ortak kenarlarına göre gövdelere ayırır */
export function govdeleme(yuz) {
  const at = yuz.map((_, i) => i), kok = (i) => (at[i] === i ? i : (at[i] = kok(at[i]))), m = new Map(), k = (x) => x.map((v) => Math.round(v * 20)).join();
  yuz.forEach((T, i) => { for (let j = 0; j < T.length; j += 9) for (let q = 0; q < 3; q++) { const a = k(T.slice(j + 3 * q, j + 3 * q + 3)), r = (q + 1) % 3, b = k(T.slice(j + 3 * r, j + 3 * r + 3)), s = a < b ? a + "|" + b : b + "|" + a; if (m.has(s)) at[kok(i)] = kok(m.get(s)); else m.set(s, i); } });
  const g = new Map(); yuz.forEach((T, i) => { const r = kok(i); (g.get(r) || g.set(r, []).get(r)).push(T); }); return [...g.values()].map((yuz, i) => ({ ad: "Gövde " + (i + 1), yuz }));
}
/** occt-import-js sonucunu gövdelere çevirir */
export function occtGovde(r) {
  return r.meshes.map((m, i) => { const p = m.attributes.position.array, ix = m.index.array, f = m.brep_faces?.length ? m.brep_faces : [{ first: 0, last: ix.length / 3 - 1 }]; return { ad: (m.name || "").trim() || "Parça " + (i + 1), yuz: f.map(({ first, last }) => { const T = []; for (let t = first; t <= last; t++) for (let k = 0; k < 3; k++) { const q = ix[3 * t + k]; T.push(p[3 * q], p[3 * q + 1], p[3 * q + 2]); } return T; }) }; });
}
