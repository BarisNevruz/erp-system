/* HESAP MOTORU — birimler: mm, N, MPa, rad, J/mm. Tarayıcıdan bağımsızdır, Node ile de sınanır. */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a), nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const V = { sub, add, mul, dot, cross, len, nrm };

/* ---------- 1. MALZEME ve YÖNTEM ----------
   aci: Q/h² (J/mm³) → açısal çekme (°): eğim, eşik ve tepe değerleri PMC7142524 Tablo 6'daki ölçümlerdir; çelik eğrisi PMC6539453 (Seong 2019). */
export const MALZEME = {
  celik: { ad: "Yapı çeliği (S235, S275, S355)", E: 207000, fy: 355, slope: 0.155, esik: 12, tepe: 1.546, tendon: 1 },
  yuksek: { ad: "Yüksek dayanımlı çelik (S690, S700MC)", E: 207000, fy: 690, slope: 0.10, esik: 13.5, tepe: 1.41, tendon: 1 },
  paslanmaz: { ad: "Paslanmaz çelik (304, 316)", E: 194000, fy: 258, slope: 0.29, esik: 14.5, tepe: 2.81, tendon: (1.7 * 194) / (1.2 * 207) },
  aluminyum: { ad: "Alüminyum (6061, 6082, 5083)", E: 70000, fy: 110, slope: 0.81, esik: 5.5, tepe: 1.77, tendon: ((2.45 * 70) / (1.2 * 207)) * (3.75 / 2.6) },
};
/* k: ısıl verim (EN 1011-1 / ISO/TR 17671-1). ozgul: 1 mm³ dolgu için ark enerjisi (J) — programın kabulü, elle değer girilince kullanılmaz. */
export const YONTEM = {
  mag: { ad: "MIG/MAG (135) dolu tel", kod: "135 / 131", k: 0.8, ozgul: 52, pasoZ: 8, I: 270, U: 28 },
  ozlu: { ad: "Özlü tel (136, 138)", kod: "136 / 138", k: 0.8, ozgul: 56, pasoZ: 8, I: 260, U: 28 },
  mma: { ad: "Elektrot (111)", kod: "111", k: 0.8, ozgul: 70, pasoZ: 6, I: 160, U: 25 },
  tig: { ad: "TIG (141)", kod: "141", k: 0.6, ozgul: 220, pasoZ: 4, I: 160, U: 14 },
  toz: { ad: "Tozaltı (121)", kod: "121", k: 1.0, ozgul: 42, pasoZ: 10, I: 550, U: 31 },
  lazer: { ad: "Lazer / lazer-MAG (521)", kod: "521", k: 0.8, ozgul: 22, pasoZ: 6, I: 200, U: 26 },
};

/** Bir paso için açısal çekme (derece). x = Q_net/h² (J/mm³) */
export function aciPaso(x, m = MALZEME.celik) {
  if (!(x > 0)) return 0;
  const celik = (x) => (x < 9.3345 ? 0.155 * x : x < 13.7265 ? -0.0243 * x * x + 0.5518 * x - 1.5866 : Math.max(0, 3.1936 - 0.13 * x));
  if (m === MALZEME.celik) return celik(x);
  return x <= m.esik ? Math.min(m.slope * x, m.tepe) : (m.tepe * celik((x / m.esik) * 11.354)) / 1.5459;
}
/** Köşe kaynağında ısı dik levhayla paylaşıldığı için eğri tepeden sonra düşürülmez (güvenli taraf): dikiş büyüdükçe açı azalmaz. */
export const aciKose = (x, m) => (x >= (m === MALZEME.celik ? 11.354 : m.esik) ? m.tepe : aciPaso(x, m));

/* Blodgett (inç): Δ = 0,02·W·ω^1,3/t². Metriğe çevrilmiş hali; Δ başlık kenarının kalkması. */
export const blodgettFlans = (W, z, t) => (0.02 * W * (z / 25.4) ** 1.3) / (t / 25.4) ** 2;
export const blodgettEnine = (Aw, t, g) => (0.2 * Aw) / t + 0.05 * g;
export const blodgettSehim = (Aw, d, L, I) => (0.005 * Aw * d * L * L) / I;
/* Satoh–Terasaki / Kim: enine çekme */
export const satohEnine = (Q, h) => { const x = Q / h / h; return x <= 6.27 ? (1.16e-3 * Q) / h : h * (1.44e-4 * (Math.min(x, 20) ** 2 - Math.min(x, 20)) + 2.5e-3); };
export const alinEnine = (Q, h) => (2.85e-3 * Q) / h;
/** Büzülme (tendon) kuvveti, N. Q: net ısı (J/mm) */
export const tendon = (Q, m = MALZEME.celik) => 200 * Q * m.tendon;

/** Alın kaynağı kesiti. Dönen: Aw (mm², %10 taşma dahil), üst ve alt alan */
export function agiz(tip, t, g, aci, kok) {
  const tg = Math.tan(((aci / 2) * Math.PI) / 180), f = clamp(kok, 0, t);
  let ust = 0, alt = 0;
  if (tip === "I") ust = g * t + 0.15 * t * t;
  else if (tip === "V") ust = g * t + (t - f) ** 2 * tg;
  else if (tip === "YV") ust = g * t + ((t - f) ** 2 * Math.tan((aci * Math.PI) / 180)) / 2;
  else if (tip === "X") { const d = (t - f) / 2; ust = (g * t) / 2 + d * d * tg; alt = ust; }
  else if (tip === "U") { const r = Math.min(6, t / 3); ust = g * t + 2 * r * (t - f - r) + (Math.PI * r * r) / 2 + (t - f - r) ** 2 * Math.tan((8 * Math.PI) / 180); }
  return { Aw: 1.1 * (ust + alt), ust: 1.1 * ust, alt: 1.1 * alt };
}
/** Çok pasolu alın kaynağında açısal çekme: her pasoda o ana kadar dolan kalınlık kullanılır (Seong 2019 yöntemi). */
export function aciAlin({ tip, t, g, aci, kok, Qpaso, Apaso, m, iki }) {
  const a = agiz(tip, t, g, aci, kok), tg = Math.tan(((aci / 2) * Math.PI) / 180);
  const yanHesap = (A, taban, tavan) => {
    const n = Math.max(1, Math.ceil(A / Apaso - 0.15)), Ap = A / n, q = Qpaso * (Ap / Apaso);
    let top = 0, dolan = 0;
    for (let i = 0; i < n; i++) {
      dolan += Ap / 1.1;
      let lo = 0, hi = tavan - taban;
      for (let k = 0; k < 30; k++) { const h = (lo + hi) / 2; (g * h + h * h * tg < dolan ? (lo = h) : (hi = h)); }
      const h = tip === "I" || tip === "U" ? Math.min(t, taban + (t * dolan * 1.1) / A) : taban + lo;
      if (i > 0 || n === 1) top += aciPaso(q / h / h, m);
    }
    return { n, top, q };
  };
  const u = yanHesap(a.ust, kok, tip === "X" ? t / 2 + kok / 2 : t);
  if (tip === "I" && u.n === 1 && iki) return { n: 2, aci: 0.25 * u.top, Aw: a.Aw, Qtop: u.q * 2 };
  if (tip === "X") { const d = yanHesap(a.alt, t / 2, t); return { n: u.n + d.n, aci: Math.abs(u.top - d.top) , Aw: a.Aw, Qtop: u.q * u.n + d.q * d.n }; }
  return { n: u.n, aci: u.top, Aw: a.Aw, Qtop: u.q * u.n };
}

/** En küçük köşe dikişi (AWS D1.1 tablosu, metrik) */
export const enAzZ = (t) => (t <= 6 ? 3 : t <= 13 ? 5 : t <= 19 ? 6 : 8);

/** Bir kaynağın ısısı ve serbest çekmeleri. w: {tip, z, agizTip, bosluk, aci, kok, yan, kesik} ; h1: çekilen sac, h2: diğer sac */
export function kaynakHesap(w, h1, h2, ay) {
  const y = YONTEM[ay.yontem], m = MALZEME[ay.malzeme];
  const fazla = ay.kim === "robot" ? 1 : ay.olculu ? 1 : 1.25;
  if (w.tip === "alin") {
    const t = Math.min(h1, h2), a0 = agiz(w.agizTip, t, w.bosluk, w.aci, w.kok);
    let Qark = ay.elle ? (ay.U * ay.I * 60) / ay.hiz : null;
    let Apaso = Qark ? Qark / y.ozgul : Math.min(y.pasoZ ** 2 / 2 * 0.9, Math.max(9, 3.2 * t));
    if (!Qark) Qark = Math.min(Apaso, a0.ust) * y.ozgul;
    const Q1 = Qark * y.k;
    const r = aciAlin({ tip: w.agizTip, t, g: w.bosluk, aci: w.aci, kok: w.kok, Qpaso: Q1, Apaso: Math.min(Apaso, a0.ust), m, iki: w.yan === "cift" });
    const S = Math.max(blodgettEnine(r.Aw, t, w.bosluk), alinEnine(r.Qtop, t)) * (m === MALZEME.celik || m === MALZEME.yuksek ? 1 : m.tendon ** 0.5);
    return { paso: r.n, Aw: r.Aw, Qark, Q1, Qtop: r.Qtop, x: Q1 / t / t, aci: (r.aci * Math.PI) / 180, S, F: tendon(r.Qtop, m), z: t, h: t };
  }
  const z = w.z * fazla, Aw = 1.1 * (z * z) / 2, yan = w.yan === "cift" ? 2 : 1;
  const n = ay.elle ? 1 : Math.max(1, Math.ceil((z / y.pasoZ) ** 2 - 0.15));
  const Qark = ay.elle ? (ay.U * ay.I * 60) / ay.hiz : (Aw / n) * y.ozgul, Q1 = Qark * y.k;
  const x = Q1 / h1 / h1, bir = n * aciKose(x, m), k = w.kesik ? clamp(w.kesik, 10, 100) / 100 : 1;
  const S = n * satohEnine(Q1, h1) * yan * k;
  return { paso: n * yan, Aw: Aw * yan, Qark, Q1, Qtop: Q1 * n * yan * k, x, aci: ((bir * yan * k) * Math.PI) / 180, aciWeb: ((yan === 1 ? aciKose(Q1 / h2 / h2, m) * n * 0.7 * k : 0) * Math.PI) / 180, S, F: tendon(Q1 * n * yan * k, m), z, h: h1 };
}

/** Dönme rijitliği katsayısı C (N·mm/mm/rad): Masubuchi, C = t⁴/(1+w/5) kg·mm, w g/cm */
export const dirilik = (t, Aw) => (9.81 * t ** 4) / (1 + (Aw * 0.00785 * 10) / 5 / 1);

/* ---------- 2. STANDART SINIRLARI (ISO 13920) ---------- */
const BOY = [30, 120, 400, 1000, 2000, 4000, 8000, 12000, 16000, 20000];
export const DUZLUK = { E: [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8], F: [1, 1.5, 3, 4.5, 6, 8, 10, 12, 14, 16], G: [1.5, 3, 5.5, 9, 11, 16, 20, 22, 25, 25], H: [2.5, 5, 9, 14, 18, 26, 32, 36, 40, 40] };
export const UZUNLUK = { A: [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9], B: [1, 2, 2, 3, 4, 6, 8, 10, 12, 14, 16], C: [1, 3, 4, 6, 8, 11, 14, 18, 21, 24, 27], D: [1, 4, 7, 9, 12, 16, 21, 27, 32, 36, 40] };
export const duzlukSinir = (sinif, L) => { let i = 0; while (i < 9 && L > BOY[i + 1]) i++; return DUZLUK[sinif][i]; };
export const uzunlukSinir = (sinif, L) => { let i = 0; while (i < 10 && L > BOY[i]) i++; return UZUNLUK[sinif][i]; };

/* ---------- 3. LEVHA AĞI ----------
   Levha: {ad, govde, o:[x,y,z] orta düzlem köşesi, u, v (birim), W, H, t, poly?: [[u,v]...] halkalar} */
export const nokta = (p, a, b, c = 0) => add(add(p.o, mul(p.u, a)), add(mul(p.v, b), mul(p.n, c)));
export const yerel = (p, q) => { const d = sub(q, p.o); return [dot(d, p.u), dot(d, p.v), dot(d, p.n)]; };
export function icinde(p, a, b, pay = 0) {
  if (a < -pay || b < -pay || a > p.W + pay || b > p.H + pay) return false;
  if (!p.poly) return true;
  let ic = false;
  for (const h of p.poly) for (let i = 0, j = h.length - 1; i < h.length; j = i++) { const [x1, y1] = h[i], [x2, y2] = h[j]; if (y1 > b !== y2 > b && a < ((x2 - x1) * (b - y1)) / (y2 - y1) + x1) ic = !ic; }
  if (!ic && pay > 0) return kenarUzak(p, a, b) <= pay;
  return ic;
}
export const kenarlar = (p) => { const h = p.poly || [[[0, 0], [p.W, 0], [p.W, p.H], [0, p.H]]]; const r = []; for (const g of h) g.forEach((q, i) => { const s = g[(i + 1) % g.length]; if (Math.hypot(s[0] - q[0], s[1] - q[1]) > 1e-6) r.push([q, s]); }); return r; };
export function kenarUzak(p, a, b) { let m = 1e9; for (const [q, s] of kenarlar(p)) { const dx = s[0] - q[0], dy = s[1] - q[1], k = clamp(((a - q[0]) * dx + (b - q[1]) * dy) / (dx * dx + dy * dy), 0, 1); m = Math.min(m, Math.hypot(a - q[0] - k * dx, b - q[1] - k * dy)); } return m; }
export const hazirla = (L) => L.map((p, i) => ({ govde: i, ad: "Parça " + (i + 1), ...p, n: nrm(cross(p.u, p.v)) }));

/** Levhalar arasındaki temas çizgilerini bulur: T, köşe, alın, bindirme. */
export function temaslar(P) {
  const bul = [];
  const ekle = (A, B, tip, p0, p1, ic) => {
    if (len(sub(p1, p0)) < Math.max(8, 0.9 * Math.min(P[A].t, P[B].t))) return;
    for (const b of bul) { if (((b.A === A && b.B === B) || (b.A === B && b.B === A)) && b.tip === tip) { const m = mul(add(p0, p1), 0.5), d = nrm(sub(b.p1, b.p0)), r = sub(m, b.p0), k = dot(r, d); if (Math.abs(dot(nrm(sub(p1, p0)), d)) > 0.98 && len(sub(r, mul(d, k))) < 1.2 * (P[A].t + P[B].t) && k > -5 && k < len(sub(b.p1, b.p0)) + 5) { if (tip !== "bindirme" || len(sub(r, mul(d, k))) < 2) return; } } }
    bul.push({ A, B, tip, p0, p1, ic });
  };
  for (let b = 0; b < P.length; b++) for (let a = 0; a < P.length; a++) {
    if (a === b) continue;
    const A = P[a], B = P[b], ayni = A.govde === B.govde, cs = Math.abs(dot(A.n, B.n)), pay = ayni ? 3.5 * Math.max(A.t, B.t) : 2;
    if (ayni && A.boru && B.boru) continue;
    for (const [q, s] of kenarlar(B)) {
      const g0 = nokta(B, ...q), g1 = nokta(B, ...s), L = len(sub(g1, g0)), n = Math.max(4, Math.min(80, Math.ceil(L / 12)));
      let bas = null, son = null, tipS = null;
      const bitir = () => { if (bas !== null && son > bas) ekle(a, b, tipS, add(g0, mul(sub(g1, g0), bas)), add(g0, mul(sub(g1, g0), son)), ayni); bas = null; };
      for (let i = 0; i <= n; i++) {
        const k = clamp(i / n, 0.002, 0.998), G = add(g0, mul(sub(g1, g0), k)), [x, y, zz] = yerel(A, G), d = Math.abs(zz);
        let tip = null;
        if (cs < 0.9) { const eg = B.t * 0.5 * cs; if (d <= A.t / 2 + eg + pay && icinde(A, x, y, B.t / 2 + pay)) tip = kenarUzak(A, x, y) < 0.8 * Math.max(A.t, B.t) + (ayni ? pay : 0) ? "kose" : "T"; }
        else if (d < 0.35 * Math.min(A.t, B.t) + 0.6 && Math.abs(A.t - B.t) < 60 && d < Math.abs(A.t - B.t) / 2 + 1) { if (kenarUzak(A, x, y) <= (ayni ? pay : 6) && !icinde(A, x, y, -0.01 - 1)) tip = "alin"; }
        else if (Math.abs(d - (A.t + B.t) / 2) < 1.5 && icinde(A, x, y, 0) && !ayni) tip = "bindirme";
        if (tip && (bas === null || tip === tipS || (tip !== "alin" && tipS !== "alin" && tip !== "bindirme" && tipS !== "bindirme"))) { if (bas === null) { bas = i / n; tipS = tip; } son = i / n; if (tip === "T") tipS = "T"; }
        else if (bas !== null) bitir();
      }
      bitir();
    }
  }
  // profilin yan duvarı levhaya yatıyorsa aynı yerdeki T temasları tekrar sayılmaz
  const yakin = (c, d) => { const x = nrm(sub(c.p1, c.p0)), y = nrm(sub(d.p1, d.p0)), r = sub(mul(add(c.p0, c.p1), 0.5), d.p0); return Math.abs(dot(x, y)) > 0.98 && len(sub(r, mul(y, dot(r, y)))) < 2 * (P[c.A].t + P[c.B].t); };
  const gs = (c) => [P[c.A].govde, P[c.B].govde].sort().join();
  for (let i = bul.length - 1; i >= 0; i--) if (bul[i].tip !== "bindirme" && !bul[i].ic && bul.some((d) => d.tip === "bindirme" && gs(d) === gs(bul[i]) && yakin(bul[i], d))) bul.splice(i, 1);
  // uzun bir temasın ucunda ya da üstünde kalan kısa kesişmeler atılır
  const boy = (c) => len(sub(c.p1, c.p0)), uz = (c, x) => { const d = sub(c.p1, c.p0), k = clamp(dot(sub(x, c.p0), d) / dot(d, d), 0, 1); return len(sub(sub(x, c.p0), mul(d, k))); };
  P.forEach((p, i) => { if (!p.boru) return; const j = P.findIndex((q) => q.boru && q.govde === p.govde && len(sub(q.boru.mer, p.boru.mer)) < 1e-6 && q.boru.i === (p.boru.i + 1) % p.boru.N && len(sub(q.o, nokta(p, 0, p.H))) < 1); if (j >= 0) bul.push({ A: i, B: j, tip: "dilim", p0: nokta(P[j], 0, 0), p1: nokta(P[j], P[j].W, 0), ic: true }); });
  return bul.filter((c) => c.tip === "dilim" || !bul.some((d) => d !== c && ((d.A === c.A && d.B === c.B) || (d.A === c.B && d.B === c.A)) && c.tip !== "bindirme" && d.tip !== "bindirme" && (boy(d) > boy(c) * 1.01 || (Math.abs(boy(d) - boy(c)) <= boy(c) * 0.01 && bul.indexOf(d) < bul.indexOf(c))) && uz(d, c.p0) < 1.1 * (P[c.A].t + P[c.B].t) && uz(d, c.p1) < 1.1 * (P[c.A].t + P[c.B].t)));
}
/** Temas çizgilerini gövde çiftine göre dikişlere toplar. */
export function dikisler(P) {
  const T = temaslar(P), D = [];
  for (const c of T) {
    if (c.ic) continue;
    let g = D.find((d) => d.tip === c.tip && d.boruMu && (P[c.A].boru || P[c.B].boru) && d.gA === P[c.A].govde && d.gB === P[c.B].govde);
    if (g) g.seg.push(c); else D.push({ tip: c.tip, gA: P[c.A].govde, gB: P[c.B].govde, boruMu: !!(P[c.A].boru || P[c.B].boru), seg: [c] });
  }
  const by = (d) => d.seg.reduce((s, c) => s + len(sub(c.p1, c.p0)), 0), enb = Math.max(0, ...D.map(by)); D.sort((a, b) => (a.tip === "bindirme" && by(a) < 0.2 * enb) - (b.tip === "bindirme" && by(b) < 0.2 * enb));
  return { dikis: D.map((d, i) => ({ ...d, no: i, boy: d.seg.reduce((s, c) => s + len(sub(c.p1, c.p0)), 0) })), ic: T.filter((c) => c.ic) };
}

/* ---------- 4. SONLU ELEMAN (dikdörtgen levha: Q6 zar + ACM eğilme) ---------- */
function elemanK(a, b, t, E, nu = 0.3) {
  const D0 = E / (1 - nu * nu), D = [[D0, D0 * nu, 0], [D0 * nu, D0, 0], [0, 0, (D0 * (1 - nu)) / 2]];
  const K = Array.from({ length: 24 }, () => new Float64Array(24));
  const gp = [-1 / Math.sqrt(3), 1 / Math.sqrt(3)], X = [-1, 1, 1, -1], Y = [-1, -1, 1, 1];
  // zar: 8 + 4 uyumsuz kip
  const M = Array.from({ length: 12 }, () => new Float64Array(12));
  for (const r of gp) for (const s of gp) {
    const B = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
    for (let i = 0; i < 4; i++) { const dx = (X[i] * (1 + Y[i] * s)) / 4 * (2 / a), dy = (Y[i] * (1 + X[i] * r)) / 4 * (2 / b); B[0][2 * i] = dx; B[1][2 * i + 1] = dy; B[2][2 * i] = dy; B[2][2 * i + 1] = dx; }
    const gx = -2 * r * (2 / a), gy = -2 * s * (2 / b);
    B[0][8] = gx; B[2][9] = gx; B[2][10] = gy; B[1][11] = gy;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { let q = 0; for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) q += B[k][i] * D[k][l] * B[l][j]; M[i][j] += q * t * (a * b) / 4; }
  }
  for (let k = 11; k >= 8; k--) for (let i = 0; i < k; i++) { const f = M[i][k] / M[k][k]; for (let j = 0; j < k; j++) M[i][j] -= f * M[k][j]; }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) K[6 * (i >> 1) + (i & 1)][6 * (j >> 1) + (j & 1)] = M[i][j];
  // eğilme: w = polinom(12), θx = ∂w/∂y, θy = −∂w/∂x
  const pol = (x, y) => [1, x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3, x ** 3 * y, x * y ** 3];
  const px = (x, y) => [0, 1, 0, 2 * x, y, 0, 3 * x * x, 2 * x * y, y * y, 0, 3 * x * x * y, y ** 3], py = (x, y) => [0, 0, 1, 0, x, 2 * y, 0, x * x, 2 * x * y, 3 * y * y, x ** 3, 3 * x * y * y];
  const C = [];
  for (let i = 0; i < 4; i++) { const x = (X[i] * a) / 2, y = (Y[i] * b) / 2; C.push(pol(x, y), py(x, y), px(x, y).map((v) => -v)); }
  const Ci = ters(C), Db = (E * t ** 3) / (12 * (1 - nu * nu));
  const g3 = [-Math.sqrt(0.6), 0, Math.sqrt(0.6)], w3 = [5 / 9, 8 / 9, 5 / 9], Q = Array.from({ length: 12 }, () => new Float64Array(12)), Bort = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
  g3.forEach((r, ri) => g3.forEach((s, si) => {
    const x = (r * a) / 2, y = (s * b) / 2, w = (w3[ri] * w3[si] * a * b) / 4;
    const k = [[0, 0, 0, 2, 0, 0, 6 * x, 2 * y, 0, 0, 6 * x * y, 0], [0, 0, 0, 0, 0, 2, 0, 0, 2 * x, 6 * y, 0, 6 * x * y], [0, 0, 0, 0, 2, 0, 0, 4 * x, 4 * y, 0, 6 * x * x, 6 * y * y]]; // κ = −(w,xx ; w,yy ; 2w,xy) işareti aşağıda
    for (let i = 0; i < 12; i++) { for (let q = 0; q < 3; q++) Bort[q][i] += k[q][i] * w; for (let j = 0; j < 12; j++) Q[i][j] += w * Db * (k[0][i] * (k[0][j] + nu * k[1][j]) + k[1][i] * (k[1][j] + nu * k[0][j]) + (k[2][i] * k[2][j] * (1 - nu)) / 2); }
  }));
  const yer = []; for (let i = 0; i < 4; i++) yer.push(6 * i + 2, 6 * i + 3, 6 * i + 4);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { let q = 0; for (let k = 0; k < 12; k++) if (Ci[k][i]) for (let l = 0; l < 12; l++) q += Ci[k][i] * Q[k][l] * Ci[l][j]; K[yer[i]][yer[j]] += q; }
  // yük: ∫Bᵀ D ε0 (zar) ve ∫Bᵀ Db κ0 (eğilme)
  const fz = [0, 1, 2].map((q) => { const f = new Float64Array(24); for (let i = 0; i < 4; i++) { const dx = (X[i] / 4) * (2 / a) * a * b, dy = (Y[i] / 4) * (2 / b) * a * b; const B = [[dx, 0], [0, dy], [dy, dx]]; for (let c = 0; c < 2; c++) for (let k = 0; k < 3; k++) f[6 * i + c] += t * D[k][q] * B[k][c]; } return f; });
  const Dm = [[Db, Db * nu, 0], [Db * nu, Db, 0], [0, 0, (Db * (1 - nu)) / 2]];
  const fe = [0, 1, 2].map((q) => { const f = new Float64Array(24); for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) for (let r = 0; r < 3; r++) f[yer[i]] += Ci[k][i] * Bort[r][k] * Dm[r][q]; return f; });
  const dr = 1e-3 * E * t * a * b; // düzlem içi dönme için küçük direnç
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K[6 * i + 5][6 * j + 5] += dr * (i === j ? 1 : -1 / 3) + (i === j ? dr * 1e-3 : 0);
  return { K, fz, fe, D, Dm };
}
function ters(A) { const n = A.length, M = A.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]); for (let i = 0; i < n; i++) { let p = i; for (let k = i; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= d; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; } } return M.map((r) => r.slice(n)); }

/** Zarf (skyline) Cholesky. */
class Zarf {
  constructor(n, ilk) { this.n = n; this.ilk = ilk; this.p = new Float64Array(n + 1); for (let i = 0; i < n; i++) this.p[i + 1] = this.p[i] + (i - ilk[i] + 1); this.a = new Float64Array(this.p[n]); }
  ekle(i, j, v) { if (i < j) [i, j] = [j, i]; this.a[this.p[i] + j - this.ilk[i]] += v; }
  coz1() { const { n, ilk, p, a } = this; for (let i = 0; i < n; i++) { const fi = ilk[i], pi = p[i] - fi; for (let j = fi; j < i; j++) { const fj = ilk[j], pj = p[j] - fj, k0 = fi > fj ? fi : fj; let s = a[pi + j]; for (let k = k0; k < j; k++) s -= a[pi + k] * a[pj + k]; a[pi + j] = s / a[pj + j]; } let s = a[pi + i]; for (let k = fi; k < i; k++) s -= a[pi + k] * a[pi + k]; if (!(s > 0)) throw new Error("denge kurulamadı"); a[pi + i] = Math.sqrt(s); } }
  coz(b) { const { n, ilk, p, a } = this, x = Float64Array.from(b); for (let i = 0; i < n; i++) { const pi = p[i] - ilk[i]; let s = x[i]; for (let k = ilk[i]; k < i; k++) s -= a[pi + k] * x[k]; x[i] = s / a[pi + i]; } for (let i = n - 1; i >= 0; i--) { const pi = p[i] - ilk[i], v = (x[i] /= a[pi + i]); for (let k = ilk[i]; k < i; k++) x[k] -= a[pi + k] * v; } return x; }
}

/** Modeli kurar ve çarpanlarına ayırır. */
export function modelKur(P, tumTemas, E, hedef = 700) {
  const alan = P.reduce((s, p) => s + p.W * p.H, 0), h0 = Math.sqrt(alan / hedef);
  const dugum = [], elem = [], ag = [];
  P.forEach((p, pi) => {
    // temas çizgileri ızgaraya oturtulur
    const kesU = [], kesV = [];
    for (const c of tumTemas) if ((c.A === pi || c.B === pi) && c.tip !== "dilim") { const q = yerel(p, c.p0), s = yerel(p, c.p1); if (Math.abs(q[0] - s[0]) < 1) kesU.push((q[0] + s[0]) / 2); if (Math.abs(q[1] - s[1]) < 1) kesV.push((q[1] + s[1]) / 2); if (!P[c.A].boru && !P[c.B].boru) { if (Math.abs(q[1] - s[1]) < 1) kesU.push(q[0], s[0]); if (Math.abs(q[0] - s[0]) < 1) kesV.push(q[1], s[1]); } }
    // kenardaki dikişin yanına dar bir sıra: büzülme kuvveti gerçek yerinde etkisin
    if (!p.boru) for (const [K, L] of [[kesU, p.W], [kesV, p.H]]) for (const x of [...K]) { const e = Math.max(2 * p.t, L / 40); if (x < e && L > 6 * e) K.push(e); if (x > L - e && L > 6 * e) K.push(L - e); }
    const bol = (L, D, kes) => {
      const enaz = p.boru ? 1 : 4, h = Math.min(Math.max(h0, D / 60), L / enaz, 4 * Math.max(h0, 1e-9));
      const yk = Math.min(0.12 * h, p.t); let c = [0, L, ...kes.filter((x) => x > yk && x < L - yk)].sort((x, y) => x - y); c = c.filter((x, i) => !i || x - c[i - 1] > Math.min(0.25 * h, 1.5 * p.t) || x === L); if (c.length > 2 && c.at(-1) - c.at(-2) < Math.min(0.2 * h, 1.4 * p.t)) c.splice(-2, 1);
      const r = [0]; for (let i = 1; i < c.length; i++) { const n = Math.max(1, Math.round((c[i] - c[i - 1]) / h)); for (let k = 1; k <= n; k++) r.push(c[i - 1] + ((c[i] - c[i - 1]) * k) / n); } return r;
    };
    const ince = Math.min(p.W, p.H), uz = Math.max(p.W, p.H), hs = Math.min(h0, ince / 4) * 3.5;
    let U = bol(p.W, p.H, kesU), Vv = bol(p.H, p.W, kesV);
    const sik = (r, L, digerH) => { const hedefh = Math.max(digerH * 4, L / 70); const y = [r[0]]; for (let i = 1; i < r.length; i++) { const d = r[i] - r[i - 1], n = Math.max(1, Math.ceil(d / Math.max(hedefh, h0))); for (let k = 1; k <= n; k++) y.push(r[i - 1] + (d * k) / n); } return y; };
    U = sik(U, p.W, p.H / Math.max(1, Vv.length - 1)); Vv = sik(Vv, p.H, p.W / Math.max(1, U.length - 1));
    const nu = U.length, nv = Vv.length, id = new Int32Array(nu * nv).fill(-1), hc = [];
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) if (icinde(p, (U[i] + U[i + 1]) / 2, (Vv[j] + Vv[j + 1]) / 2)) hc.push([i, j]);
    const al = (i, j) => { const k = j * nu + i; if (id[k] < 0) { id[k] = dugum.length; dugum.push({ x: nokta(p, U[i], Vv[j]), p: pi, a: U[i], b: Vv[j] }); } return id[k]; };
    const e0 = elem.length;
    for (const [i, j] of hc) elem.push({ p: pi, n: [al(i, j), al(i + 1, j), al(i + 1, j + 1), al(i, j + 1)], a: U[i + 1] - U[i], b: Vv[j + 1] - Vv[j], c: [(U[i] + U[i + 1]) / 2, (Vv[j] + Vv[j + 1]) / 2], ij: [i, j] });
    ag.push({ U, V: Vv, id, nu, nv, e0, e1: elem.length });
  });
  const ND = dugum.length * 6;
  // noktanın içinde bulunduğu eleman ve şekil fonksiyonları
  const bulE = (pi, a, b) => { let en = null, m = 1e18; for (let e = ag[pi].e0; e < ag[pi].e1; e++) { const q = elem[e], dx = Math.max(0, Math.abs(a - q.c[0]) - q.a / 2), dy = Math.max(0, Math.abs(b - q.c[1]) - q.b / 2), d = dx * dx + dy * dy; if (d < m) { m = d; en = q; if (!d) break; } } const r = clamp((2 * (a - en.c[0])) / en.a, -1, 1), s = clamp((2 * (b - en.c[1])) / en.b, -1, 1); return { e: en, N: [((1 - r) * (1 - s)) / 4, ((1 + r) * (1 - s)) / 4, ((1 + r) * (1 + s)) / 4, ((1 - r) * (1 + s)) / 4], uzak: Math.sqrt(m) }; };
  // bağlar
  const bag = [];
  const tplam = tumTemas;
  for (const c of tplam) {
    const B = P[c.B], q = yerel(B, c.p0), s = yerel(B, c.p1), L = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1, d = [(s[0] - q[0]) / L, (s[1] - q[1]) / L], g = ag[c.B], secili = [];
    const hx = Math.min(...dfark(g.U)), hy = Math.min(...dfark(g.V)), tol = 0.55 * Math.max(Math.abs(d[1]) * Math.max(...dfark(g.U)), Math.abs(d[0]) * Math.max(...dfark(g.V)));
    dugum.forEach((nn, i) => { if (nn.p !== c.B) return; const r = [nn.a - q[0], nn.b - q[1]], k = r[0] * d[0] + r[1] * d[1], uz = Math.abs(r[0] * d[1] - r[1] * d[0]); if (k > -0.3 * (hx + hy) && k < L + 0.3 * (hx + hy) && uz < tol) secili.push([i, uz]); });
    const enaz = Math.min(...secili.map((x) => x[1])); 
    for (const [i, uz] of secili) if (uz <= enaz + 0.5 * tol) bag.push([i, c.A]);
  }
  const komsu = Array.from({ length: dugum.length }, () => new Set());
  for (const e of elem) for (const i of e.n) for (const j of e.n) komsu[i].add(j);
  const bagB = [], gor = new Set();
  for (const [i, A] of bag) { const k = i + "_" + A; if (gor.has(k)) continue; gor.add(k); const pt = dugum[i].x, l = yerel(P[A], pt), f = bulE(A, l[0], l[1]); if (f.e.n.includes(i)) continue; const G = nokta(P[A], ...f.e.c), r0 = f.e.n.map((x) => dugum[x].x); const orta = r0.reduce((s, x, k2) => add(s, mul(x, f.N[k2])), [0, 0, 0]); bagB.push({ i, n: f.e.n, N: f.N, r: sub(pt, orta) }); const t = [i, ...f.e.n]; for (const a of t) for (const b of t) komsu[a].add(b); }
  // RCM sıralama
  const NN = dugum.length, yeni = new Int32Array(NN).fill(-1), sira = [];
  const bfs = (s, isle) => { const sev = new Int32Array(NN).fill(-1); sev[s] = 0; const q = [s]; for (let k = 0; k < q.length; k++) { const l = [...komsu[q[k]]].filter((x) => sev[x] < 0 && (isle ? yeni[x] < 0 : true)).sort((x, y) => komsu[x].size - komsu[y].size); for (const x of l) { sev[x] = sev[q[k]] + 1; q.push(x); } } return q; };
  for (let s = 0; s < NN; s++) if (yeni[s] < 0) { let b = s; for (let k = 0; k < 3; k++) b = bfs(b, true).at(-1); for (const x of bfs(b, true)) { yeni[x] = 0; sira.push(x); } }
  sira.reverse().forEach((x, i) => (yeni[x] = i));
  const ilk = new Int32Array(ND); for (let i = 0; i < NN; i++) { let m = yeni[i]; for (const j of komsu[i]) m = Math.min(m, yeni[j]); for (let c = 0; c < 6; c++) ilk[yeni[i] * 6 + c] = m * 6; }
  const Z = new Zarf(ND, ilk), onb = new Map();
  for (const e of elem) {
    const p = P[e.p], k = [e.a.toFixed(3), e.b.toFixed(3), p.t].join();
    if (!onb.has(k)) onb.set(k, elemanK(e.a, e.b, p.t, E)); e.k = onb.get(k);
    const R = [p.u, p.v, p.n];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const gi = yeni[e.n[i]] * 6, gj = yeni[e.n[j]] * 6; if (gi < gj) continue;
      for (let bi = 0; bi < 2; bi++) for (let bj = 0; bj < 2; bj++) for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) {
        const I = gi + 3 * bi + r, J = gj + 3 * bj + s; if (I < J) continue; let v = 0;
        for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) v += R[x][r] * e.k.K[6 * i + 3 * bi + x][6 * j + 3 * bj + y] * R[y][s];
        Z.a[Z.p[I] + J - Z.ilk[I]] += v;
      }
    }
  }
  const tort = P.reduce((s, p) => s + p.t, 0) / P.length, kp = 2e2 * E * tort, kr = kp * tort * tort;
  for (const b of bagB) {
    // u_i = Σ N (u_j + θ_j × r) ; θ_i = Σ N θ_j
    const satir = [];
    for (let c = 0; c < 3; c++) { const t = [[b.i, c, -1]]; b.n.forEach((j, q) => { t.push([j, c, b.N[q]]); const [x, y, z] = b.r; const m = [[0, z, -y], [-z, 0, x], [y, -x, 0]][c]; m.forEach((v, d) => v && t.push([j, 3 + d, v * b.N[q]])); }); satir.push([t, kp]); }
    for (let c = 0; c < 3; c++) { const t = [[b.i, 3 + c, -1]]; b.n.forEach((j, q) => t.push([j, 3 + c, b.N[q]])); satir.push([t, kr]); }
    for (const [t, k] of satir) for (const [i, c, v] of t) for (const [j, d, w] of t) { const I = yeni[i] * 6 + c, J = yeni[j] * 6 + d; if (I >= J) Z.a[Z.p[I] + J - Z.ilk[I]] += k * v * w; }
  }
  const yum = 1e-7 * E * tort; for (let i = 0; i < NN; i++) for (let c = 0; c < 6; c++) Z.ekle(yeni[i] * 6 + c, yeni[i] * 6 + c, (c < 3 ? 1 : 100 * tort) * yum * (300 / NN));
  Z.coz1();
  const coz = (f) => { const b = new Float64Array(ND); for (let i = 0; i < NN; i++) for (let c = 0; c < 6; c++) b[yeni[i] * 6 + c] = f[6 * i + c]; const x = Z.coz(b), u = new Float64Array(ND); for (let i = 0; i < NN; i++) for (let c = 0; c < 6; c++) u[6 * i + c] = x[yeni[i] * 6 + c]; return u; };
  return { P, dugum, elem, ag, ND, coz, bulE, E, temas: tumTemas, bagSay: bagB.length };
}
const dfark = (r) => { const y = []; for (let i = 1; i < r.length; i++) y.push(r[i] - r[i - 1]); return y; };

/** Dikiş parçasının iç gerinim yükleri. Birim: S=1 mm, θ=1 rad, F=1 N. dön: {fS, fT, fF, U0, boy, enerji} */
export function dikisYuk(M, seg, pay) {
  const f = { S: new Float64Array(M.ND), T: new Float64Array(M.ND), F: new Float64Array(M.ND) }; let U0 = 0;
  for (const { plaka, p0, p1, wS, wT, wF, isT } of pay) {
    const p = M.P[plaka], q = yerel(p, p0), s = yerel(p, p1), L = Math.hypot(s[0] - q[0], s[1] - q[1]); if (L < 1e-6) continue;
    const d = [(s[0] - q[0]) / L, (s[1] - q[1]) / L], n = [-d[1], d[0]], g = M.ag[plaka];
    const hU = Math.max(...dfark(g.U)), hV = Math.max(...dfark(g.V)), hc = Math.abs(n[0]) * hU + Math.abs(n[1]) * hV, ha = Math.abs(d[0]) * hU + Math.abs(d[1]) * hV;
    const sec = []; let A = 0, dn = 1e9;
    for (let e = g.e0; e < g.e1; e++) { const c = M.elem[e].c, r = [c[0] - q[0], c[1] - q[1]], k = r[0] * d[0] + r[1] * d[1]; if (k > -ha * 0.5 && k < L + ha * 0.5) dn = Math.min(dn, Math.abs(r[0] * n[0] + r[1] * n[1])); }
    const band = Math.max(dn * 1.35, 0.72 * hc * (Math.abs(d[0]) > 0.98 || Math.abs(d[1]) > 0.98 ? 0.75 : 1.2), 0);
    for (let e = g.e0; e < g.e1; e++) { const el = M.elem[e], r = [el.c[0] - q[0], el.c[1] - q[1]], k = r[0] * d[0] + r[1] * d[1], yb = (Math.abs(d[0]) * el.a + Math.abs(d[1]) * el.b) / 2, ort = Math.max(0, Math.min(L, k + yb) - Math.max(0, k - yb)) / (2 * yb); if (ort > 0.01 && Math.abs(r[0] * n[0] + r[1] * n[1]) <= band) { sec.push([el, ort]); A += el.a * el.b * ort; } }
    if (!sec.length) continue;
    const nn = [n[0] * n[0], n[1] * n[1], 2 * n[0] * n[1]], dd = [d[0] * d[0], d[1] * d[1], 2 * d[0] * d[1]], R = [p.u, p.v, p.n], buk = L / A;
    for (const [el, o] of sec) {
      const yk = (dizi, vek, hedef, kat) => { if (!kat) return; for (let i = 0; i < 4; i++) for (let bl = 0; bl < 2; bl++) for (let c = 0; c < 3; c++) { let v = 0; for (let x = 0; x < 3; x++) { let l = 0; for (let z = 0; z < 3; z++) l += dizi[z][6 * i + 3 * bl + x] * vek[z]; v += R[x][c] * l; } hedef[6 * el.n[i] + 3 * bl + c] += v * kat; } };
      yk(el.k.fz, nn, f.S, -wS * buk * o); yk(el.k.fz, [dd[0] - 0.3 * nn[0], dd[1] - 0.3 * nn[1], dd[2] - 0.3 * nn[2]], f.F, (-wF / (M.E * p.t)) * buk * o);
      if (wT) { yk(el.k.fe, nn, f.T, wT * buk * o); const Db = el.k.Dm[0][0]; U0 += Db * (wT * buk) ** 2 * o * o * el.a * el.b; }
    }
  }
  return { ...f, U0 };
}

/* ---------- 5. ANALİZ ---------- */
/** Dikişin hangi levhada nasıl çektiğini belirler (yön ve pay). */
export function dikisPay(P, d, w, h) {
  const l = [];
  for (const c of d.seg) {
    const A = P[c.A], B = P[c.B], s = { p0: c.p0, p1: c.p1 };
    const orta = mul(add(c.p0, c.p1), 0.5), bm = nokta(B, ...agirlik(B)), am = nokta(A, ...agirlik(A));
    if (d.tip === "alin") {
      const yon = w.ters ? -1 : 1, ayniYon = dot(A.n, B.n) > 0 ? 1 : -1;
      l.push({ plaka: c.A, ...s, wS: h.S / 2, wT: (yon * h.aci) / 2, wF: (h.F * A.t) / (A.t + B.t) }, { plaka: c.B, ...s, wS: h.S / 2, wT: (yon * ayniYon * h.aci) / 2, wF: (h.F * B.t) / (A.t + B.t) });
    } else if (d.tip === "bindirme") {
      const ust = dot(sub(bm, am), A.n) > 0 ? 1 : -1;
      l.push({ plaka: c.A, ...s, wS: h.S, wT: ust * h.aci, wF: (h.F * A.t) / (A.t + B.t) }, { plaka: c.B, ...s, wS: 0, wT: 0, wF: (h.F * B.t) / (A.t + B.t) });
    } else {
      const ust = dot(sub(bm, orta), A.n) >= 0 ? 1 : -1, kenar = d.tip === "kose" ? 0.5 : 1;
      // tek taraflı dikişte dik levha dikiş tarafına yatar
      const enYan = nrm(cross(nrm(sub(c.p1, c.p0)), sub(bm, orta))); const yan = (w.ters ? -1 : 1) * (d.boruMu ? (dot(B.n, sub(bm, d.merkez || bm)) >= 0 ? 1 : -1) : 1);
      l.push({ plaka: c.A, ...s, wS: h.S * kenar, wT: ust * h.aci * kenar, wF: (h.F * A.t) / (A.t + B.t) }, { plaka: c.B, ...s, wS: 0, wT: d.boruMu ? 0 : yan * (h.aciWeb || 0), wF: (h.F * B.t) / (A.t + B.t) });
    }
  }
  return l;
}
/** Uç uca kaynayan aynı düzlemdeki levhalar tek yüzey sayılır (düzlük böyle ölçülür). */
export function yuzeyler(P, D) { const k = P.map((_, i) => i), kok = (i) => (k[i] === i ? i : (k[i] = kok(k[i]))); for (const d of D) if ((d.tip === "alin" || d.tip === "bindirme") && !d.boruMu) for (const c of d.seg) if (Math.abs(dot(P[c.A].n, P[c.B].n)) > 0.996) k[kok(c.B)] = kok(c.A); const g = new Map(); P.forEach((_, i) => { const r = kok(i); (g.get(r) || g.set(r, []).get(r)).push(i); }); return [...g.values()]; }
export const ACI_SINIR = { A: [6, 4.5, 3], B: [13, 9, 6], C: [18, 13, 9], D: [26, 22, 18] };
export const agirlik = (p) => { if (!p.poly) return [p.W / 2, p.H / 2]; const h = p.poly[0]; let A = 0, x = 0, y = 0; h.forEach((q, i) => { const s = h[(i + 1) % h.length], k = q[0] * s[1] - s[0] * q[1]; A += k; x += (q[0] + s[0]) * k; y += (q[1] + s[1]) * k; }); return A ? [x / 3 / A, y / 3 / A] : [p.W / 2, p.H / 2]; };

export const EN_AZ_KALAN = 0.3; // soğuyunca sökülen mengenede ölçülen en iyi kazanç %70 (kaynak: Experimental … fixture time, 2019)

export class Analiz {
  constructor(P, D, ic, W, ay, ayar = {}) {
    this.P = P; this.D = D; this.W = W; this.ay = ay;
    const m = MALZEME[ay.malzeme]; this.m = m;
    this.M = modelKur(P, [...ic, ...D.flatMap((d) => d.seg)], m.E, ayar.hedef || 700);
    const top = D.reduce((s, d, i) => s + (W[i].aktif ? d.boy : 0), 0) || 1;
    this.dk = [];
    D.forEach((d, i) => {
      const w = W[i]; if (!w.aktif) return;
      const A = P[d.seg[0].A], B = P[d.seg[0].B], h = kaynakHesap({ ...w, tip: d.tip === "alin" ? "alin" : "kose" }, A.t, B.t, ay), pay = dikisPay(P, d, w, h);
      const n = clamp(Math.round((ayar.parca || 24) * (d.boy / top)), 1, 8), dil = [];
      // animasyon için dikiş n parçaya bölünür; toplamı tam dikişe eşittir
      for (let k = 0; k < n; k++) { const pp = []; if (d.seg.length === 1) for (const q of pay) pp.push({ ...q, p0: add(q.p0, mul(sub(q.p1, q.p0), k / n)), p1: add(q.p0, mul(sub(q.p1, q.p0), (k + 1) / n)) }); else pay.forEach((q, j) => { if (Math.floor((Math.floor(j / 2) * n) / d.seg.length) === k) pp.push(q); }); if (!pp.length) continue; const f = dikisYuk(this.M, null, pp), g = new Float64Array(this.M.ND); for (let q = 0; q < g.length; q++) g[q] = f.S[q] + f.F[q]; dil.push({ pp, uSF: this.M.coz(g), uT: this.M.coz(f.T) }); }
      const tam = dikisYuk(this.M, null, pay), uSF = topla(dil.map((x) => x.uSF)), uT = topla(dil.map((x) => x.uT));
      const hk = h.h, C = dirilik(hk, h.Aw / (w.yan === "cift" && d.tip !== "alin" ? 2 : 1)), th2 = pay.reduce((s, q) => s + 0, 0);
      const Lth = h.aci * d.boy;
      this.dk.push({ i, d, w, h, pay, dil, uSF, uT, fT: tam.T, U0: tam.U0, C, Lth });
    });
    this.dk.forEach((k) => (k.rS = this.oran(k, dotv(k.fT, k.uT))));
    this.serbest = this.birlestir(this.dk.map((k) => k.rS));
  }
  /** Tutulma oranı: φ/φ0 = 1/(1+K/C) */
  oran(k, fu) { if (!k.h.aci) return 1; const Mo = Math.max(0, (k.U0 - fu) / k.Lth), K = Mo / k.h.aci; return 1 / (1 + K / k.C); }
  birlestir(r) { const u = new Float64Array(this.M.ND); this.dk.forEach((k, j) => { for (let i = 0; i < u.length; i++) u[i] += k.uSF[i] + r[j] * k.uT[i]; }); return u; }
  /** Noktada levha düzlemine dik birim kuvvetin çözümü (mengene adayı) */
  aday(pi, a, b, tek = 0) {
    this.on ||= new Map(); const key = [pi, a.toFixed(1), b.toFixed(1), tek].join("|"); if (this.on.has(key)) return this.on.get(key);
    const { e, N } = this.M.bulE(pi, a, b), n = this.P[pi].n, f = new Float64Array(this.M.ND); e.n.forEach((d, q) => { for (let c = 0; c < 3; c++) f[6 * d + c] += N[q] * n[c]; });
    const k = { pi, a, b, e, N, n, tek, u: this.M.coz(f) }; this.on.set(key, k); return k;
  }
  deger(k, u) { let s = 0; k.e.n.forEach((d, q) => { for (let c = 0; c < 3; c++) s += k.N[q] * k.n[c] * u[6 * d + c]; }); return s; }
  /** Mengeneler takılıyken ve söküldükten sonra */
  mengeneli(L) {
    const n = L.length; if (!n) return { u: this.serbest, son: this.serbest, R: [], oran: this.dk.map((k) => k.rS), sonOran: this.dk.map((k) => k.rS) };
    const C = L.map((p) => L.map((q) => this.deger(p, q.u))), ort = C.reduce((s, r, i) => s + r[i], 0) / n; C.forEach((r, i) => (r[i] += 1e-9 * ort));
    // Dayama yalnız iter: levhayı aşağı çekmesi gereken dayama devreden çıkar
    for (const p of L) if (p.tek) { const g0 = L.map((q) => this.deger(q, this.serbest)), l0 = cholC(cholK(C), g0); const kot = L.filter((q, i) => q.tek && -l0[i] * q.tek < 0); if (kot.length) return this.mengeneli2(L, kot); break; }
    const F = cholK(C), r = this.dk.map((k) => { const g = L.map((p) => this.deger(p, k.uT)), l = cholC(F, g); return this.oran(k, dotv(k.fT, k.uT) - dotv(g, l)); });
    const u0 = this.birlestir(r), g = L.map((p) => this.deger(p, u0)), l = cholC(F, g), u = Float64Array.from(u0);
    L.forEach((p, i) => { for (let q = 0; q < u.length; q++) u[q] -= l[i] * p.u[q]; });
    const s = r.map((x, i) => Math.max(x, EN_AZ_KALAN * this.dk[i].rS));
    return { u, son: this.birlestir(s), R: l, oran: r, sonOran: s };
  }
  mengeneli2(L, kot) { const kal = L.filter((x) => !kot.includes(x)), s = this.mengeneli(kal), R = new Float64Array(L.length); kal.forEach((x, i) => (R[L.indexOf(x)] = s.R[i])); return { ...s, R }; }
  /** Katı cisim hareketi çıkarılmış yer değiştirme */
  temizle(u) {
    const X = this.M.dugum, n = X.length, A = Array.from({ length: 6 }, () => new Float64Array(6)), b = new Float64Array(6), o = [0, 0, 0]; X.forEach((d) => d.x.forEach((v, i) => (o[i] += v / n)));
    X.forEach((d, i) => { const r = sub(d.x, o), J = [[1, 0, 0, 0, r[2], -r[1]], [0, 1, 0, -r[2], 0, r[0]], [0, 0, 1, r[1], -r[0], 0]]; for (let c = 0; c < 3; c++) for (let p = 0; p < 6; p++) { b[p] += J[c][p] * u[6 * i + c]; for (let q = 0; q < 6; q++) A[p][q] += J[c][p] * J[c][q]; } });
    for (let p = 0; p < 6; p++) A[p][p] += 1e-6; const x = cholC(cholK(A), b), y = new Float64Array(3 * n);
    X.forEach((d, i) => { const r = sub(d.x, o), w = cross([x[3], x[4], x[5]], r); for (let c = 0; c < 3; c++) y[3 * i + c] = u[6 * i + c] - x[c] - w[c]; }); return y;
  }
  /** Sonuç sayıları: levha düzlükleri, kısalmalar, açılar */
  olcu(u, sinif = "F", aciS = "B") {
    const X = this.M.dugum; this.yz ||= yuzeyler(this.P, this.D);
    const lev = this.yz.map((uye) => {
      const p = this.P[uye[0]], N = []; X.forEach((d, i) => uye.includes(d.p) && N.push(i));
      const L = N.map((i) => { const q = yerel(p, X[i].x), v = [u[6 * i], u[6 * i + 1], u[6 * i + 2]]; return [q[0], q[1], dot(v, p.n), dot(v, p.u), dot(v, p.v)]; });
      const m = [0, 1].map((c) => L.reduce((x, r) => x + r[c], 0) / L.length), S = [[1e-9, 0, 0], [0, 1e-9, 0], [0, 0, 1e-9]], g = [0, 0, 0]; for (const r of L) { const t = [1, r[0] - m[0], r[1] - m[1]]; for (let i = 0; i < 3; i++) { g[i] += t[i] * r[2]; for (let j = 0; j < 3; j++) S[i][j] += t[i] * t[j]; } }
      const c = cholC(cholK(S), g); let mn = 1e9, mx = -1e9; for (const r of L) { const e = r[2] - c[0] - c[1] * (r[0] - m[0]) - c[2] * (r[1] - m[1]); mn = Math.min(mn, e); mx = Math.max(mx, e); }
      const uc = (k) => { const lo = Math.min(...L.map((r) => r[k])), hi = Math.max(...L.map((r) => r[k])), o = (f) => { const l = L.filter(f); return l.reduce((x, r) => x + r[3 + k], 0) / l.length; }, e = (hi - lo) * 0.01 + 1e-6; return { L: hi - lo, d: o((r) => r[k] < lo + e) - o((r) => r[k] > hi - e) }; };
      const U = uc(0), V2 = uc(1), uz = Math.max(U.L, V2.L); return { uye, pi: uye[0], boru: !!p.boru, duz: mx - mn, sinir: duzlukSinir(sinif, uz), uz, kis: [U, V2], don3: cross(p.n, add(mul(p.u, -c[1]), mul(p.v, -c[2]))) };
    });
    const t = this.temizle(u); let enb = 0; for (let i = 0; i < X.length; i++) enb = Math.max(enb, Math.hypot(t[3 * i], t[3 * i + 1], t[3 * i + 2]));
    const yz = (pi) => lev.find((l) => l.uye.includes(pi));
    const aci = this.dk.map((k) => { const c = k.d.seg[0]; if (k.d.tip === "alin" || k.d.tip === "bindirme" || k.d.boruMu) return null; const a = Math.abs(dot(sub(yz(c.A).don3, yz(c.B).don3), nrm(sub(c.p1, c.p0)))), kol = (pi) => { const l = yz(pi), d = nrm(sub(c.p1, c.p0)), p = this.P[pi]; return Math.abs(dot(d, p.u)) > 0.7 ? l.kis[1].L : l.kis[0].L; }, kk = Math.min(kol(c.A), kol(c.B)), s = ACI_SINIR[aciS][kk <= 400 ? 0 : kk <= 1000 ? 1 : 2]; return { rad: a, mm: a * kk, kol: kk, sinir: (s * kk) / 1000 }; });
    const el = lev.filter((l) => !l.boru), kt = (el.length ? el : lev).reduce((s, l) => (l.duz / l.sinir > s.duz / s.sinir ? l : s)), ka = aci.filter(Boolean).reduce((s, a) => (!s || a.mm / a.sinir > s.mm / s.sinir ? a : s), null);
    return { lev, enb, aci, kotu: kt, duz: kt.duz, sinir: kt.sinir, kotuAci: ka, oran: Math.max(kt.duz / kt.sinir, ka ? ka.mm / ka.sinir : 0) };
  }
  /** Burkulma (çanaklaşma) kontrolü: levhanın serbest kolunda basma gerilmesi / kritik gerilme */
  burkulma() {
    return this.P.map((p, pi) => {
      const Y = [], uz = {}; let F = 0; // dikişlere dik yöndeki konumlar
      for (const k of this.dk) for (const q of k.pay) if (q.plaka === pi && q.wF) { const a = yerel(p, q.p0), b = yerel(p, q.p1), uD = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 1 : 0, g = (uz[uD] ||= { F: 0, y: [], bo: uD ? p.W : p.H, en: uD ? p.H : p.W }); g.F += (q.wF * Math.hypot(a[0] - b[0], a[1] - b[1])) / g.bo; g.y.push(uD ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2); }
      let en = { oran: 0 };
      for (const g of Object.values(uz)) {
        const s = g.F / (g.en * p.t), y = g.y.map((v) => clamp(v, 0, g.en)).sort((a, b) => a - b), bol = [[y[0], 0], [g.en - y.at(-1), 0]]; for (let i = 1; i < y.length; i++) bol.push([y[i] - y[i - 1], 1]);
        for (const [b, iki] of bol) { if (b < 5 * p.t) continue; const kk = iki ? 4 : 0.425 + (b / g.bo) ** 2, scr = (kk * Math.PI ** 2 * this.m.E) / (12 * 0.91) * (p.t / b) ** 2; if (s / scr > en.oran) en = { oran: s / scr, s, scr }; }
      }
      return { pi, ...en };
    });
  }
  /** En iyi mengene yerleri: her adımda çarpılmayı en çok azaltan noktayı (simetriğiyle) ekler. */
  yerBul({ pay = 40, enCok = 12, sinif = "F", guc = 10000 } = {}) {
    this.guc = guc;
    const gr = [], es2 = {};
    for (const k of this.dk) {
      const c0 = k.d.seg[0], tutulan = k.d.tip === "alin" || k.d.tip === "bindirme" ? [c0.A, c0.B] : k.d.boruMu ? [c0.A] : [c0.A, c0.B];
      const segl = k.d.boruMu ? k.d.seg.filter((_, i) => i % Math.max(1, Math.round(k.d.seg.length / 8)) === 0 && (k.cev = k.cev || {})) : [c0];
      for (const c of segl) {
        const L = len(sub(c.p1, c.p0)), n = k.d.boruMu || L < 200 ? 1 : clamp(Math.round(L / 180) + 1, 2, 7), kp = Math.min(Math.max(25, 0.04 * L), L / 4);
        const nokt = (x, uz) => {
          const G = add(c.p0, mul(nrm(sub(c.p1, c.p0)), x)), t = [];
          for (const pi of new Set(tutulan)) { const p = this.P[pi], q = yerel(p, G), d = nrm(sub(yerel(p, c.p1), yerel(p, c.p0))), nr = [-d[1], d[0]]; for (const s of [1, -1]) { const a = q[0] + s * nr[0] * uz, b = q[1] + s * nr[1] * uz; if (icinde(p, a, b) && kenarUzak(p, a, b) > Math.min(8, p.t) && this.erisim(pi, a, b)) t.push({ pi, a, b }); } }
          const ana = t.filter((q) => k.d.tip === "alin" || k.d.tip === "bindirme" || q.pi === c0.A || k.d.boruMu), dik = t.filter((q) => !ana.includes(q));
          if (ana.length && k.d.tip !== "bindirme") for (const pi of k.d.tip === "alin" ? [c0.A] : [c0.A]) { const p = this.P[pi], q = yerel(p, G), pc = k.pay.find((z) => z.plaka === pi && z.wT); if (pc) ana.push({ pi, a: q[0], b: q[1], tek: -Math.sign(pc.wT) * -1 }); }
          return [ana, dik];
        };
        for (const uz of [pay, pay * 2, pay * 3.5]) for (let i = 0; i < Math.ceil(n / 2); i++) {
          const x = n === 1 ? L / 2 : kp + ((L - 2 * kp) * i) / (n - 1), [a1, d1] = nokt(x, uz), es = n > 1 && i !== n - 1 - i, [a2, d2] = es ? nokt(L - x, uz) : [[], []];
          if (k.d.boruMu) { const w = Math.round((k.d.seg.indexOf(c) / k.d.seg.length) * 8), l = [...a1]; for (const ad of ["h" + uz, (w % 2) + "y" + uz]) { if (!k.cev[ad]) { k.cev[ad] = []; gr.push(k.cev[ad]); } k.cev[ad].push(...l); } continue; }
          if (a1.length + a2.length) { gr.push([...a1, ...a2]); const an = [k.d.tip, Math.round(k.d.boy / 5), this.P[c0.A].t, this.P[c0.B].t, uz, i].join(); (es2[an] ||= []).push(...a1, ...a2); } if (d1.length + d2.length) gr.push([...d1, ...d2]);
        }
      }
    }
    for (const g of Object.values(es2)) { const t = g.filter((q, i) => !g.slice(0, i).some((s) => s.pi === q.pi && !s.tek === !q.tek && Math.hypot(s.a - q.a, s.b - q.b) < 45)); if (!gr.some((x) => x.length === g.length && x[0] === g[0])) gr.push(t); }
    // serbest köşeler: dördü birlikte
    for (const p of this.P) if (!p.boru) { const e = Math.max(12, Math.min(30, p.W / 8, p.H / 8)), pi = this.P.indexOf(p), q = [[e, e], [p.W - e, e], [p.W - e, p.H - e], [e, p.H - e]].filter(([a, b]) => icinde(p, a, b)).map(([a, b]) => ({ pi, a, b })).filter((t) => this.uzakDikis(t) >= pay * 0.95 && this.erisim(pi, t.a, t.b)); if (q.length) gr.push(q); }
    const say = (t) => t.map((x) => this.aday(x.pi, x.a, x.b, x.tek || 0)), men = (l) => l.filter((x) => !x.tek).length, yer = (t) => nokta(this.P[t.pi], t.a, t.b), secili = [];
    let L = [], sk = this.skor([], sinif);
    const ilk = sk;
    for (let adim = 0; adim < 14; adim++) {
      let en = null;
      for (const g of gr) { const y = g.filter((t) => !secili.some((s) => !s.tek === !t.tek && len(sub(yer(s), yer(t))) < 45)); if (!men(y) || men(secili) + men(y) > enCok) continue; const s = this.skor([...L, ...say(y)], sinif); const ver = (sk - s) / Math.sqrt(men(y)); if (!en || ver > en.ver) en = { y, s, ver }; }
      if (!en || en.s > sk * (L.length < 4 ? 0.999 : 0.95)) break;
      en.y.forEach((t) => (t.g = adim)); secili.push(...en.y); L = say(secili); sk = en.s;
    }
    // gereksizleri çıkar
    for (let g = 13; g >= 0; g--) { const d = secili.filter((t) => t.g !== g); if (d.length === secili.length || men(d) < 4) continue; const y = this.skor(say(d), sinif); if (y < sk * 1.02) { secili.splice(0, 99, ...d); sk = y; } }
    // Tutmak çarpılmayı azaltmıyorsa alışılmış düzen: en uzun dikişin iki ucunda, iki yanda
    if (sk > 0.9 * ilk) { const kl = gr.filter((g) => men(g) >= 4 && men(g) <= enCok); const say0 = kl.map((g) => [g, this.skor(say(g), sinif)]).filter(([, s]) => s < 1.03 * ilk).sort((a, b) => men(a[0]) - men(b[0]) || a[1] - b[1])[0]; if (say0) { secili.splice(0, 99, ...say0[0]); sk = say0[1]; } }
    // En az dört noktadan tutulur (yerinde durması için): uçlardan tamamla
    if (men(secili) < 4) for (const g of gr) { const y = g.filter((t) => !secili.some((s) => !s.tek === !t.tek && len(sub(yer(s), yer(t))) < 45)); if (men(y) >= 2 && men(secili) + men(y) <= Math.max(6, enCok)) { const s = this.skor([...say(secili), ...say(y)], sinif); if (s < sk * 1.15) { secili.push(...y); sk = s; } } if (men(secili) >= 4) break; }
    return secili;
  }
  /** Mengene bu noktaya ulaşabilir mi? Kutu ve boru içleri, üstü kapalı yerler elenir. dön: hangi yüz açık (1, -1) ya da 0 */
  erisim(pi, a, b) {
    const p = this.P[pi], carp = (o, d, m) => this.P.some((q, i) => { if (i === pi) return false; const k = dot(d, q.n); if (Math.abs(k) < 1e-6) return false; const s = dot(sub(q.o, o), q.n) / k; if (s < 1 || s > m) return false; const r = yerel(q, add(o, mul(d, s))); return icinde(q, r[0], r[1], 0.5); });
    const acik = (y) => { const o = nokta(p, a, b, (y * p.t) / 2 + y), n = mul(p.n, y); if (carp(o, n, 120)) return false; const h = add(o, mul(n, 60)); if ([[p.u, 1], [p.u, -1], [p.v, 1], [p.v, -1]].every(([d, i]) => carp(h, mul(d, i), 3000))) return false; if (!carp(o, n, 3000)) return true; return ![[p.u, 1], [p.u, -1], [p.v, 1], [p.v, -1]].map(([d, i]) => carp(h, mul(d, i), 3000)).reduce((s, x, i, l) => s || (i % 2 === 1 && x && l[i - 1]), false); };
    if (Math.abs(p.n[2]) > 0.7) { const y = p.n[2] > 0 ? 1 : -1; if (acik(y)) return y; return acik(-y) && this.P.some((q) => q !== p && dot(sub(nokta(q, q.W / 2, q.H / 2), nokta(p, a, b)), mul(p.n, -y)) > 0) ? -y : 0; }
    return acik(1) ? 1 : acik(-1) ? -1 : 0;
  }
  uzakDikis(t) { const G = nokta(this.P[t.pi], t.a, t.b); let m = 1e9; for (const k of this.dk) for (const c of k.d.seg) { const d = sub(c.p1, c.p0), k2 = clamp(dot(sub(G, c.p0), d) / dot(d, d), 0, 1); m = Math.min(m, len(sub(sub(G, c.p0), mul(d, k2)))); } return m; }
  /** Kaynak sırasındaki oynama + sökülünce kalan çekme (küçük iyidir) */
  skor(L, sinif) {
    const n = L.length, D = this.dk; let r = D.map((k) => k.rS), l = [];
    this.ozet ||= this.ornek();
    const o = this.ozet, m = o.length;
    if (n) { L.forEach((p) => { p.o ||= o.map((k) => this.deger(k, p.u)); p.gT ||= D.map((k) => this.deger(p, k.uT)); p.gS ||= D.map((k) => this.deger(p, k.uSF)); p.C ||= new Map(); });
      const C = L.map((p, i) => L.map((q, j) => { if (j < i) return 0; let v = p.C.get(q); if (v === undefined) { v = this.deger(p, q.u); p.C.set(q, v); q.C.set(p, v); } return v; })); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) C[i][j] = C[j][i]; const ort = C.reduce((s, x, i) => s + x[i], 0) / n; C.forEach((x, i) => (x[i] += 1e-9 * ort));
      const F = cholK(C); r = D.map((k, q) => { const g = L.map((p) => p.gT[q]); k.fu ??= dotv(k.fT, k.uT); return this.oran(k, k.fu - dotv(g, cholC(F, g))); });
      l = cholC(F, L.map((p) => D.reduce((s, k, q) => s + p.gS[q] + r[q] * p.gT[q], 0)));
    }
    let sir = 0, son = 0;
    const a = new Float64Array(m), b = new Float64Array(m);
    for (let i = 0; i < m; i++) { let x = 0, y = 0; D.forEach((k, q) => { x += o[i].S[q] + r[q] * o[i].T[q]; y += o[i].S[q] + Math.max(r[q], EN_AZ_KALAN * k.rS) * o[i].T[q]; }); for (let j = 0; j < n; j++) x -= l[j] * L[j].o[i]; a[i] = x; b[i] = y; }
    // plaka başına düzlemden sapma karesi
    const da = o.grup.map((g) => sapma(a, o, g)), db = o.grup.map((g) => sapma(b, o, g)); da.forEach((x) => (sir += x.s)); db.forEach((x) => (son += x.s));
    for (const q of o.cift) { sir += 0.3 * (dot(sub(da[q.a].r, db[q.a].z), q.d) - dot(sub(da[q.b].r, db[q.b].z), q.d)) ** 2 * q.k; son += 0.3 * dot(sub(db[q.a].r, db[q.b].r), q.d) ** 2 * q.k; }
    let asim = 0; for (let i = 0; i < n; i++) if (!L[i].tek) asim = Math.max(asim, Math.abs(l[i]) / (this.guc || 1e9) - 1);
    // tutulmayan parçaların kayması da sayılır
    let kay = 0; if (n < 3) kay = 1; return (Math.sqrt(son / o.grup.length) + 0.5 * Math.sqrt(sir / o.grup.length) * (1 + kay)) * (1 + Math.max(0, asim));
  }
  ornek() {
    const o = []; o.grup = []; o.cift = []; this.yz ||= yuzeyler(this.P, this.D); const yer = new Map();
    this.yz.forEach((uye) => { const g = [], ana = this.P[uye[0]]; for (const pi of uye) { const p = this.P[pi]; for (const x of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const y of [0.02, 0.5, 0.98]) { const a = p.W * (p.W >= p.H ? x : y), b = p.H * (p.W >= p.H ? y : x); if (!icinde(p, a, b)) continue; const { e, N } = this.M.bulE(pi, a, b), k = { pi, a, b, e, N, n: ana.n }; const q = yerel(ana, nokta(p, a, b)); k.a = q[0]; k.b = q[1]; k.S = this.dk.map((d) => this.deger(k, d.uSF)); k.T = this.dk.map((d) => this.deger(k, d.uT)); g.push(o.length); o.push(k); } } if (g.length > 3) { uye.forEach((pi) => yer.set(pi, o.grup.length)); g.p = ana; o.grup.push(g); } });
    for (const k of this.dk) { if (k.d.tip === "alin" || k.d.boruMu || k.d.tip === "bindirme") continue; const c = k.d.seg[0], a = yer.get(c.A), b = yer.get(c.B); if (a === undefined || b === undefined || a === b) continue; const m = Math.min(this.P[c.A].W, this.P[c.A].H, this.P[c.B].W, this.P[c.B].H); o.cift.push({ a, b, d: nrm(sub(c.p1, c.p0)), k: m * m }); }
    return o;
  }
}
function sapma(w, o, g) { const S = [[1e-9, 0, 0], [0, 1e-9, 0], [0, 0, 1e-9]], v = [0, 0, 0]; const a0 = g.reduce((s, i) => s + o[i].a, 0) / g.length, b0 = g.reduce((s, i) => s + o[i].b, 0) / g.length; for (const i of g) { const r = [1, o[i].a - a0, o[i].b - b0]; for (let p = 0; p < 3; p++) { v[p] += r[p] * w[i]; for (let q = 0; q < 3; q++) S[p][q] += r[p] * r[q]; } } const c = cholC(cholK(S), v); let s = 0; for (const i of g) s += (w[i] - c[0] - c[1] * (o[i].a - a0) - c[2] * (o[i].b - b0)) ** 2; const p = g.p; return { s: s / g.length, r: cross(p.n, add(mul(p.u, -c[1]), mul(p.v, -c[2]))), z: [0, 0, 0] }; }
const topla = (L) => { const u = Float64Array.from(L[0]); for (let k = 1; k < L.length; k++) for (let i = 0; i < u.length; i++) u[i] += L[k][i]; return u; };
const dotv = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const cholK = (A) => { const n = A.length, L = A.map((r) => Float64Array.from(r)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = L[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-300)) : s / L[j][j]; } return L; };
const cholC = (L, b) => { const n = L.length, x = Float64Array.from(b); for (let i = 0; i < n; i++) { let s = x[i]; for (let k = 0; k < i; k++) s -= L[i][k] * x[k]; x[i] = s / L[i][i]; } for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; } return x; };
/** Kaynak tarafı işareti: çubuk eksenine göre iki noktadan geçen kiriş sehmi yardımcısı */
export const kirisSehim = (F, e, L, E, I) => (F * e * L * L) / (8 * E * I);

