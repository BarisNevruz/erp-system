/* 3B GÖRÜNÜM */
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, MeshBasicMaterial, LineSegments, LineBasicMaterial, Group, Vector3, Vector2, Raycaster, CylinderGeometry, ConeGeometry, BoxGeometry, SphereGeometry, DoubleSide, CatmullRomCurve3, TubeGeometry, Color, Quaternion, PointLight } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { V, nokta, kenarlar, yerel } from "./motor.js";
const { add, mul, sub, len, nrm, cross, dot } = V, v3 = (a) => new Vector3(a[0], a[1], a[2]);
const SKALA = [[0.17, 0.42, 0.69], [0.22, 0.7, 0.67], [0.64, 0.85, 0.47], [0.96, 0.79, 0.27], [0.91, 0.35, 0.05], [0.73, 0.11, 0.11]];
const renk = (k) => { const x = Math.min(0.9999, Math.max(0, k)) * 5, i = Math.floor(x), f = x - i; return SKALA[i].map((c, j) => c + (SKALA[i + 1][j] - c) * f); };
export class Sahne {
  constructor(kutu, etiket) {
    this.kutu = kutu; this.et = etiket; this.r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); this.r.setPixelRatio(Math.min(2, devicePixelRatio)); kutu.prepend(this.r.domElement);
    this.s = new Scene(); this.k = new PerspectiveCamera(32, 1, 1, 1e6); this.k.up.set(0, 0, 1); this.s.add(new HemisphereLight(0xffffff, 0x8899aa, 2.1)); const d = new DirectionalLight(0xffffff, 1.8); d.position.set(1, -2, 3); this.s.add(d); this.isik = new PointLight(0xff7a18, 0, 0, 0); this.s.add(this.isik);
    this.c = new OrbitControls(this.k, this.r.domElement); this.c.addEventListener("change", () => this.ciz()); this.g = new Group(); this.s.add(this.g); this.ust = new Group(); this.s.add(this.ust); this.etk = [];
    new ResizeObserver(() => this.boyut()).observe(kutu); this.boyut();
    let bas; const el = this.r.domElement; el.addEventListener("pointerdown", (e) => (bas = [e.clientX, e.clientY])); el.addEventListener("pointerup", (e) => { if (!bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 5 || !this.tik) return; const h = this.vur(e); if (h) this.tik(h); });
  }
  boyut() { const w = this.kutu.clientWidth, h = this.kutu.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.k.aspect = w / h; this.k.updateProjectionMatrix(); this.ciz(); }
  vur(e) { const b = this.r.domElement.getBoundingClientRect(), m = new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), r = new Raycaster(); r.setFromCamera(m, this.k); const h = r.intersectObjects(this.g.children.filter((x) => x.userData.pi !== undefined))[0]; return h ? { pi: h.object.userData.pi, a: h.uv.x, b: h.uv.y } : null; }
  temiz(g) { for (const x of [...g.children]) { g.remove(x); x.traverse?.((y) => { y.geometry?.dispose(); y.material?.dispose?.(); }); } }
  /** M: model (ağ) */
  kur(M, D, W) {
    this.temiz(this.g); this.M = M; const X = M.dugum; this.lev = []; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; X.forEach((d) => d.x.forEach((v, i) => { mn[i] = Math.min(mn[i], v); mx[i] = Math.max(mx[i], v); })); this.mer = mul(add(mn, mx), 0.5); this.capi = len(sub(mx, mn));
    M.P.forEach((p, pi) => {
      const kay = [], ix = [], id = new Map(), al = (n, s) => { const k = n + "_" + s; if (!id.has(k)) { id.set(k, kay.length); kay.push([n, s]); } return id.get(k); }, ken = new Map();
      for (let e = M.ag[pi].e0; e < M.ag[pi].e1; e++) { const q = M.elem[e].n, u = q.map((n) => al(n, 1)), a = q.map((n) => al(n, -1)); ix.push(u[0], u[1], u[2], u[0], u[2], u[3], a[0], a[2], a[1], a[0], a[3], a[2]); for (let i = 0; i < 4; i++) { const x = q[i], y = q[(i + 1) % 4], t = y + "|" + x; ken.has(t) ? ken.delete(t) : ken.set(x + "|" + y, [x, y]); } }
      const cz = []; for (const [x, y] of ken.values()) { const o = kay.length; kay.push([x, 2], [y, 2], [y, -2], [x, -2]); ix.push(o, o + 3, o + 2, o, o + 2, o + 1); cz.push([x, y]); }
      const g = new BufferGeometry(), n = kay.length; g.setAttribute("position", new BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(3 * n), 3)); const uv = new Float32Array(2 * n); kay.forEach(([k], i) => { uv[2 * i] = X[k].a; uv[2 * i + 1] = X[k].b; }); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(ix);
      const m = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.65, metalness: 0.15 })); m.userData = { pi, kay }; this.g.add(m);
      const lg = new BufferGeometry(); lg.setAttribute("position", new BufferAttribute(new Float32Array(cz.length * 12), 3)); const l = new LineSegments(lg, new LineBasicMaterial({ color: 0x17303f })); l.userData = { cz }; this.g.add(l);
      const hg = new BufferGeometry(), hp = []; if (!p.boru || p.boru.i % 4 === 0) for (const [q, s] of p.boru ? [[[0, 0], [p.W, 0]]] : kenarlar(p)) hp.push(...nokta(p, ...q), ...nokta(p, ...s)); hg.setAttribute("position", new BufferAttribute(new Float32Array(hp), 3)); const hl = new LineSegments(hg, new LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.75 })); this.g.add(hl); this.lev.push({ m, l, hl, p });
    });
    // dikişler
    this.dik = D.map((d, i) => { const t = []; for (const c of d.seg) { const A = M.P[c.A], n = Math.max(2, Math.round(24 / d.seg.length)), z = Math.max(2.5, Math.min(M.P[c.A].t, M.P[c.B].t) * 0.45, this.capi / 260); t.push({ c, n, z }); } const mt = new MeshStandardMaterial({ color: 0xe07b00, roughness: 0.5 }), ms = t.map((x) => { const q = new Mesh(new BufferGeometry(), mt); q.userData = x; this.g.add(q); return q; }); return { ms, mt, i }; });
    if (!this.kam || this.kam !== this.capi) { this.bak(); this.kam = this.capi; }
  }
  bak(y = [-0.62, -1, 0.62]) { const d = this.capi * 1.6 * Math.max(1, 1.5 / (this.k.aspect || 1)), n = nrm(y); this.c.target.copy(v3(this.mer)); this.k.position.copy(v3(add(this.mer, mul(n, d)))); this.k.near = d / 200; this.k.far = d * 20; this.k.updateProjectionMatrix(); this.c.update(); this.ciz(); }
  yerdeg(pi, a, b, t) { const { e, N } = this.M.bulE(pi, a, b), r = [0, 0, 0]; e.n.forEach((d, q) => { for (let c = 0; c < 3; c++) r[c] += N[q] * t[3 * d + c]; }); return r; }
  /** t: düğüm yer değiştirmeleri (3n), s: abartı, enb: renk ölçeği */
  guncel(t, s, enb) {
    this.t = t; this.sk = s; const X = this.M.dugum;
    for (const { m, l, p } of this.lev) {
      const { kay } = m.userData, P = m.geometry.attributes.position.array, C = m.geometry.attributes.color.array; kay.forEach(([k, y], i) => { const x = X[k].x, h = (Math.sign(y) * p.t) / 2, u = [t[3 * k], t[3 * k + 1], t[3 * k + 2]], c = renk(len(u) / enb); for (let j = 0; j < 3; j++) { P[3 * i + j] = x[j] + p.n[j] * h + u[j] * s; C[3 * i + j] = c[j] ** 1.6; } });
      m.geometry.attributes.position.needsUpdate = m.geometry.attributes.color.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
      const L = l.geometry.attributes.position.array; l.userData.cz.forEach(([a, b], i) => [a, b, a, b].forEach((k, q) => { const h = ((q < 2 ? 1 : -1) * p.t) / 2; for (let j = 0; j < 3; j++) L[12 * i + 3 * q + j] = X[k].x[j] + p.n[j] * h + t[3 * k + j] * s; })); l.geometry.attributes.position.needsUpdate = true; l.geometry.computeBoundingSphere();
    }
    for (const d of this.dik) for (const q of d.ms) { const { c, n, z } = q.userData, A = this.M.P[c.A], B = this.M.P[c.B], yon = nrm(sub(nokta(B, B.W / 2, B.H / 2), mul(add(c.p0, c.p1), 0.5))), y = mul(A.n, dot(yon, A.n) >= 0 ? A.t / 2 : -A.t / 2), nk = []; for (let i = 0; i <= n; i++) { const g = add(c.p0, mul(sub(c.p1, c.p0), i / n)), a = yerel(A, g), u = this.yerdeg(c.A, a[0], a[1], t), taban = nokta(A, a[0], a[1]); nk.push(v3(add(add(taban, y), mul(u, s)))); } q.geometry.dispose(); q.geometry = new TubeGeometry(new CatmullRomCurve3(nk), n, z, 7, false); }
    this.isaret(); this.ciz();
  }
  /** Mengene, dayama, numara ve ölçü işaretleri */
  isaret(I = this.I) {
    this.I = I; this.temiz(this.ust); this.etk = []; if (!I || !this.t) return; const b = this.capi, bo = Math.max(b * 0.045, 6);
    const yer = (pi, a, c, y = 0) => { const p = this.M.P[pi]; return add(nokta(p, a, c, y), mul(this.yerdeg(pi, a, c, this.t), this.sk)); };
    const cis = (g, m, p, n) => { const q = new Mesh(g, m); q.position.copy(v3(p)); q.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v3(n))); this.ust.add(q); return q; };
    for (const m of I.men || []) {
      const p = this.M.P[m.pi]; if (!p) continue; const yatik = Math.abs(p.n[2]) > 0.5, up = !m.tek && m.yuz ? m.yuz : yatik ? Math.sign(p.n[2]) : 1, n = mul(p.n, up);
      if (m.tek) { const q = yer(m.pi, m.a, m.b, (-up * p.t) / 2); cis(new BoxGeometry(bo * 0.9, bo * 0.35, bo * 0.9), new MeshStandardMaterial({ color: 0x1d4ed8 }), add(q, mul(n, -bo * 0.18)), n); continue; }
      const kir = new MeshStandardMaterial({ color: 0xc62828, roughness: 0.4 }), u = yer(m.pi, m.a, m.b, (up * p.t) / 2), a = yer(m.pi, m.a, m.b, (-up * p.t) / 2);
      cis(new CylinderGeometry(bo * 0.24, bo * 0.24, bo * 0.12, 16), kir, add(u, mul(n, bo * 0.06)), n); cis(new CylinderGeometry(bo * 0.09, bo * 0.09, bo * 0.8, 10), kir, add(u, mul(n, bo * 0.5)), n);
      cis(new ConeGeometry(bo * 0.24, bo * 0.4, 16), new MeshStandardMaterial({ color: 0x64748b }), add(a, mul(n, -bo * 0.2)), n); this.etk.push([add(u, mul(n, bo * 1.05)), m.no, "em"]);
    }
    for (const e of I.et || []) this.etk.push([add(yer(e.pi, e.a, e.b, e.y || 0), e.kay || [0, 0, 0]), e.m, e.s]);
    for (const c of I.olc || []) { const g = new BufferGeometry().setFromPoints([v3(c.p0), v3(c.p1)]), l = new LineSegments(g, new LineBasicMaterial({ color: c.sec ? 0xc62828 : 0x0b5f8a, depthTest: false })); l.renderOrder = 9; this.ust.add(l); const d = nrm(sub(c.p1, c.p0)); for (const [q, y] of [[c.p0, -1], [c.p1, 1]]) { const k = cis(new ConeGeometry(bo * 0.09, bo * 0.28, 8), new MeshBasicMaterial({ color: c.sec ? 0xc62828 : 0x0b5f8a, depthTest: false }), add(q, mul(d, -y * bo * 0.14)), mul(d, y)); k.renderOrder = 9; } this.etk.push([mul(add(c.p0, c.p1), 0.5), c.m, "eo" + (c.sec ? " sec" : "")]); }
    if (I.torc) { const q = cis(new SphereGeometry(bo * 0.28, 16, 12), new MeshBasicMaterial({ color: 0xffd166 }), I.torc, [0, 0, 1]); cis(new ConeGeometry(bo * 0.2, bo * 1.1, 12), new MeshStandardMaterial({ color: 0x334155 }), add(I.torc, [0, 0, bo * 0.85]), [0, 0, -1]); }
  }
  ciz() {
    if (!this.k) return; this.r.render(this.s, this.k); if (!this.et) return; const w = this.kutu.clientWidth, h = this.kutu.clientHeight; this.ekr = this.etk.map(([p, m, s]) => { const v = v3(p).project(this.k); return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, m, s, g: v.z < 1 }; });
    while (this.et.children.length < this.ekr.length) this.et.append(document.createElement("span")); [...this.et.children].forEach((e, i) => { const k = this.ekr[i]; e.hidden = !k || !k.g; if (k) { e.textContent = k.m; e.className = k.s; e.style.left = k.x + "px"; e.style.top = k.y + "px"; } });
  }
  /** Etiketlerle birlikte resim */
  resim() {
    this.ciz(); const c = document.createElement("canvas"), W = this.kutu.clientWidth, H = this.kutu.clientHeight, o = Math.max(1, 1400 / W); c.width = W * o; c.height = H * o; const x = c.getContext("2d"); x.fillStyle = "#f4f7f9"; x.fillRect(0, 0, c.width, c.height); x.drawImage(this.r.domElement, 0, 0, c.width, c.height); x.font = `700 ${13 * o}px Arial`; x.textAlign = "center"; x.textBaseline = "middle"; const R = { em: ["#c62828", "#fff"], ed: ["#1d4ed8", "#fff"], ek: ["#e07b00", "#fff"], eo: ["#fff", "#0b5f8a"], es: ["#facc15", "#111"], ep: ["#334", "#fff"] };
    for (const e of this.ekr) if (e.g) { const [z, y] = R[e.s.split(" ")[0]] || R.eo, g = x.measureText(e.m).width + 10 * o; x.fillStyle = z; x.beginPath(); x.roundRect(e.x * o - g / 2, e.y * o - 10 * o, g, 20 * o, 9 * o); x.fill(); x.strokeStyle = "#fff"; x.stroke(); x.fillStyle = y; x.fillText(e.m, e.x * o, e.y * o + o); }
    return [c.toDataURL("image/png"), c.width, c.height];
  }
}
