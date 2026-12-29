import * as M from "./motor.js";
import { SABLON } from "./sablon.js";
import { levhalaraAyir, solidworksOku, govdeleme, occtGovde } from "./kati.js";
import { Sahne } from "./sahne.js";
import { KAYNAK, STANDART, SENARYO } from "./veri.js";
import { DOGRU } from "./cizim.js";
import { docx, xlsx, indir, kacis } from "./dosya.js";
const { MALZEME, YONTEM, V } = M, $ = (q, k = document) => k.querySelector(q), $$ = (q, k = document) => [...k.querySelectorAll(q)];
const nf = (x, d = 1) => (Number.isFinite(x) ? x : 0).toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: d }), e = kacis, mm = (x) => nf(x, x < 1 ? 2 : 1) + " mm";
const kop = (x) => JSON.parse(JSON.stringify(x));
const varsay = () => ({ sablon: "t", olc: {}, kutu: kop(SENARYO[6].s.kutu), dosya: null, el: {}, ay: { yontem: "mag", malzeme: "celik", kim: "elle", olculu: true, elle: false, U: 28, I: 270, hiz: 350 }, dikMod: "oto", sinif: "F", aciS: "B", men: { mod: "oto", liste: [], pay: 60, enCok: 12, guc: 10 }, fikstur: "el", ad: "" });
let S = varsay(), R = null, sahne = null, sek = "program", gor = "serbest", abart = 1, anim = null, odak = null, zam = 0, dugme = "ekle";
const depo = { yaz() { try { const k = kop({ ...S, dosya: null }); localStorage.setItem("kaynak-cekme-v1", JSON.stringify(k)); } catch { /* saklama kapalı */ } }, oku() { try { const k = JSON.parse(localStorage.getItem("kaynak-cekme-v1") || "null"); if (k?.sablon && SABLON[k.sablon]) S = { ...varsay(), ...k, ay: { ...varsay().ay, ...k.ay }, men: { ...varsay().men, ...k.men } }; } catch { /* yok */ } } };
const olc = () => { const T = SABLON[S.sablon]; return Object.fromEntries(T.alan.map((a) => [a.k, S.olc[a.k] ?? a.v])); };
const SEK = [["program", "Program"], ["usta", "Usta kartı"], ["dogru", "Doğru / yanlış"], ["senaryo", "Senaryolar"], ["saglama", "Sağlama"], ["standart", "Standartlar"], ["yardim", "Nasıl kullanılır"]];

/* ---------- model ---------- */
function parcalar() {
  let L; if (S.dosya) L = S.dosya.levha; else { const T = SABLON[S.sablon]; L = S.sablon === "serbest" ? T.kur({}, S.kutu) : T.kur(olc()); }
  return M.hazirla(L.map((p) => ({ ...p })));
}
/** Otomatik dikiş seçimi */
function otoDikis(d, P, enUzun) {
  const A = P[d.seg[0].A], B = P[d.seg[0].B], t = Math.min(A.t, B.t), tk = Math.max(A.t, B.t);
  const w = { aktif: !(d.tip === "bindirme" && d.boy < 0.2 * enUzun), yan: d.tip === "T" ? "cift" : "tek", z: Math.min(Math.max(M.enAzZ(tk), 3), Math.max(2, Math.ceil(t))), kesik: 100, agizTip: "I", bosluk: 1, aci: 60, kok: 1 };
  if (d.boruMu) w.yan = "tek";
  if (d.tip === "alin") { if (t <= 4) Object.assign(w, { agizTip: "I", bosluk: Math.min(2, Math.round((t / 2) * 2) / 2), kok: 0 }); else if (t <= 16 || d.boruMu) Object.assign(w, { agizTip: "V", bosluk: 2, aci: 60, kok: 1 }); else Object.assign(w, { agizTip: "X", bosluk: 2, aci: 60, kok: 2 }); }
  return w;
}
const etkinDikis = (oto, i) => (S.dikMod === "oto" ? { ...oto, ...(S.el[i]?.aktif === undefined ? {} : { aktif: S.el[i].aktif }) } : { ...oto, ...(S.el[i] || {}) });
function hesapla() {
  const P = parcalar(); if (!P.length) throw new Error("Parça bulunamadı. Ölçüleri girin veya dosya yükleyin.");
  const { dikis: D, ic } = M.dikisler(P), enU = Math.max(0, ...D.map((d) => d.boy)), oto = D.map((d) => otoDikis(d, P, enU)), W = oto.map((o, i) => etkinDikis(o, i));
  if (!D.length) throw new Error("Parçalar birbirine değmiyor, kaynak yeri bulunamadı. Aradaki boşluk 2 mm'den az olmalı.");
  if (!W.some((w) => w.aktif)) throw new Error("Hiç dikiş seçili değil. 2. adımda en az bir dikişi işaretleyin.");
  const ay = { ...S.ay, olculu: S.ay.kim === "robot" || S.ay.olculu }, A = new M.Analiz(P, D, ic, W, ay, { hedef: P.length > 5 ? 560 : 700, parca: P.length > 5 ? 16 : 22 });
  let L = S.men.mod === "oto" ? A.yerBul({ pay: S.men.pay, enCok: S.men.enCok, sinif: S.sinif, guc: S.men.guc * 1000 }) : S.men.liste.filter((t) => P[t.pi] && M.icinde(P[t.pi], t.a, t.b, 1));
  let no = 0; L = L.map((t) => ({ pi: t.pi, a: t.a, b: t.b, tek: t.tek || 0, no: t.tek ? 0 : ++no }));
  const K = L.map((t) => A.aday(t.pi, t.a, t.b, t.tek)), g = A.mengeneli(K); L.forEach((t, i) => { t.R = g.R[i] || 0; if (!t.tek) t.yuz = A.erisim(t.pi, t.a, t.b); });
  const men = L.filter((t) => !t.tek || Math.abs(t.R) > 1);
  { const z = A.temizle(A.serbest); let m = 0; for (const v of z) m = Math.max(m, Math.abs(v)); A.sinirM = m; }
  R = { P, D, W, oto, ic, A, L: men, K, g, o0: A.olcu(A.serbest, S.sinif, S.aciS), o1: A.olcu(g.u, S.sinif, S.aciS), o2: A.olcu(g.son, S.sinif, S.aciS), bur: A.burkulma(), t0: A.temizle(A.serbest), t1: sade(g.u, A), t2: A.temizle(g.son) };
  R.sira = siraYap(); R.enk = Math.max(...R.L.filter((t) => !t.tek).map((t) => Math.abs(t.R)), 0) / 1000; R.guclu = null;
  if (S.men.mod === "oto" && !R.hizli && R.o2.duz > 0.8 * R.o0.duz && R.o0.duz > 0.25 * R.o0.sinir) { const l = A.yerBul({ pay: S.men.pay, enCok: S.men.enCok, sinif: S.sinif, guc: 1e9 }), q = l.map((t) => A.aday(t.pi, t.a, t.b, t.tek || 0)), g2 = A.mengeneli(q), o = A.olcu(g2.son, S.sinif, S.aciS); if (o.duz < 0.75 * R.o0.duz) R.guclu = { n: l.filter((t) => !t.tek).length, duz: o.duz, kN: Math.max(...l.map((t, i) => (t.tek ? 0 : Math.abs(g2.R[i])))) / 1000 }; }
  R.oneri = oneriler(); R.enk = Math.max(...R.L.filter((t) => !t.tek).map((t) => Math.abs(t.R)), 0) / 1000; return R;
}
const sade = (u, A) => { const n = A.M.dugum.length, t = new Float64Array(3 * n); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) t[3 * i + c] = u[6 * i + c]; if (R_men(A)) { let m = 0; for (const v of t) m = Math.max(m, Math.abs(v)); if (m < 1.2 * (A.sinirM ?? 1e9)) return t; } return A.temizle(u); };
let menSay = 0; const R_men = () => menSay >= 3;
/** Kaynak sırası: dikişler dıştan dengeli, her dikiş ortadan uçlara geri adımla */
function siraYap() {
  const A = R.A, o = A.dk.map((k, j) => { const n = k.dil.length, orta = (n - 1) / 2, s = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - orta) - Math.abs(b - orta) || b - a); return s.map((i, r) => ({ j, i, r })); });
  const L = [], en = Math.max(...o.map((x) => x.length)); for (let r = 0; r < en; r++) o.forEach((x) => x[r] && L.push(x[r])); return L;
}
const mengeneTip = (kN) => (kN <= 3 ? "mandallı mengene" : kN <= 10 ? "işkence (F mengene)" : kN <= 25 ? "ağır C mengene" : "köprü + kama");
const kuv = (t) => { const k = Math.abs(t.R) / 1000; return k < 0.1 ? "çok az" : `${nf(k)} kN (${nf(Math.round(k * 10.2) * 10, 0)} kg)`; };
const kalinDay = (t) => (t < 3 ? [8, "50-100"] : t <= 6 ? [15, "100-200"] : t <= 12 ? [20, "200-300"] : [30, "300-400"]);
function yer(t) {
  const p = R.P[t.pi], x = (v) => Math.abs(v[0]) > 0.99, y = (v) => Math.abs(v[1]) > 0.99, z = (v) => Math.abs(v[2]) > 0.7, ad = (v) => (S.dosya ? null : x(v) ? "soldan" : y(v) ? "önden" : z(v) ? "alttan" : null), a = ad(p.u), b = ad(p.v);
  if (p.boru) return `uçtan ${nf(t.a, 0)} mm, çevrede ${p.boru.i + 1}/16 nokta`;
  return a && b ? `${a} ${nf(t.a, 0)} mm, ${b} ${nf(t.b, 0)} mm` : `"0" köşesinden uzun kenar boyunca ${nf(p.W >= p.H ? t.a : t.b, 0)} mm, öbür yönde ${nf(p.W >= p.H ? t.b : t.a, 0)} mm`;
}
const yatikMi = (p) => Math.abs(p.n[2]) > 0.5;
const punta = () => { const t = Math.max(...R.P.map((p) => p.t)), ti = Math.min(...R.A.dk.map((k) => Math.min(R.P[k.d.seg[0].A].t, R.P[k.d.seg[0].B].t))); return { boy: Math.round(Math.min(4 * t, 50)), ara: kalinDay(ti)[1] }; };
function oneriler() {
  const L = [], o2 = R.o2, A = R.A;
  const kalan = A.dk.map((k, j) => { const aci = k.h.aci * R.g.sonOran[j], p = R.P[k.d.seg[0].A], c = k.d.seg[0], q = M.yerel(p, V.mul(V.add(c.p0, c.p1), 0.5)), d = V.nrm(V.sub(c.p1, c.p0)), kol = k.d.tip === "alin" ? Math.min(...[c.A, c.B].map((i) => (Math.abs(V.dot(d, R.P[i].u)) > 0.7 ? R.P[i].H : R.P[i].W))) : Math.abs(V.dot(d, p.u)) > 0.7 ? Math.max(q[1], p.H - q[1]) : Math.max(q[0], p.W - q[0]); return { k, aci, mm: k.d.boruMu ? 0 : (aci / 2) * kol, kol }; });
  const en = kalan.reduce((a, b) => (b.mm > a.mm ? b : a), kalan[0]);
  R.tersAci = en;
  if (en && en.mm > 0.4 && en.k.d.tip !== "kose") L.push([o2.oran > 1 ? "kot" : "bilgi", `Ters açı ver: ${en.k.no ?? ""}${dikAd(en.k.d)} için kenarları kaynaktan önce ${mm(en.mm)} ters yöne eğ. Sökünce kalan ${nf((en.aci * 180) / Math.PI, 2)}° kalkmayı bu karşılar.`]);
  const kb = R.bur.map((b) => ({ ...b, p: R.P[b.pi] })).filter((b) => b.oran > 0.8 && !b.p.boru);
  if (kb.length) L.push(["kot", `${[...new Set(kb.map((b) => b.p.ad))].join(", ")}: ince ve geniş, büzülme kuvveti sacı dalgalandırabilir (sınırın ${nf(Math.max(...kb.map((b) => b.oran)), 1)} katı). Boydan boya baskı lama ve bakır altlık kullan, dikişi küçült ya da kesik dikiş yap. Mengene bu dalgalanmayı tek başına önlemez.`]);
  if (R.A.dk.some((k) => k.d.tip !== "alin" && k.h && k.h.x > 12)) L.push(["bilgi", "Sac bu ısıya göre ince. Kalkma burada en kötü durum için hesaplandı, gerçekte daha az çıkabilir. Isıyı ya da dikişi küçültmek işi düzeltir."]);
  if (R.guclu) L.push(["uya", `Sıradan mengene bu parçayı tutamaz. Eğriliği ${mm(R.guclu.duz)}'ye indirmek için ${R.guclu.n} noktada ${nf(R.guclu.kN, 0)} kN'a (${nf(Math.round(R.guclu.kN * 10.2) * 10, 0)} kg) kadar kuvvet gerekir: ${mengeneTip(R.guclu.kN)} kullan ve \"Mengene gücü\" kutusuna yaz.`]);
  if (R.enk > S.men.guc) L.push(["uya", `En yüklü mengeneye ${nf(R.enk)} kN biniyor, girdiğiniz güç ${nf(S.men.guc)} kN. ${R.enk > 25 ? "Köprü ve kama kullan" : "Daha güçlü mengene kullan ya da mengene sayısını artır"}.`]);
  for (const k of A.dk) { if (k.d.tip === "alin" && k.w.agizTip === "V" && Math.min(R.P[k.d.seg[0].A].t, R.P[k.d.seg[0].B].t) >= 10 && !k.d.boruMu) { L.push(["bilgi", "Bu kalınlıkta X ağız açılmayı yaklaşık yarıya indirir. Parçayı çevirebiliyorsan X ağız aç."]); break; } if ((k.d.tip === "T" || k.d.tip === "bindirme") && k.w.yan === "tek" && !k.d.boruMu && k.d.tip === "T") { L.push(["bilgi", "Tek taraflı dikişte dik levha dikiş tarafına yatar. İki yandan kısa parçalarla kaynatmak dik tutar."]); break; } }
  const boyu = R.o2.lev.filter((l) => !l.boru).map((l) => ({ l, L: Math.max(l.kis[0].L, l.kis[1].L) })).sort((a, b) => b.L - a.L)[0];
  if (boyu && boyu.L > 1500 && o2.duz > 0.5 * o2.sinir && R.P.length > 2 && !kb.length) L.push(["bilgi", "Uzun kirişte boyuna eğilmeyi mengene kalıcı olarak önlemez, sökünce geri döner. Kaynaktan önce kirişe ters sehim ver ya da dikişleri karşılıklı, aynı anda ilerlet."]);
  if (MALZEME[S.ay.malzeme] === MALZEME.yuksek || Math.max(...R.P.map((p) => p.t)) > 25) L.push(["uya", "Kalın ya da yüksek dayanımlı çelik sıkı tutulursa çatlayabilir. Önce ön ısıtma sıcaklığına bak, köprüyü iki yandan kilitleme."]);
  if (S.ay.kim === "elle" && !S.ay.olculu) L.push(["bilgi", "Dikiş ölçüsünden büyük yapılırsa çekme artar. Dikiş mastarı kullan."]);
  if (S.ay.malzeme === "aluminyum" || S.ay.malzeme === "paslanmaz") L.push(["bilgi", `${MALZEME[S.ay.malzeme].ad.split(" (")[0]} normal çelikten belirgin fazla çeker. Mengeneleri sık koy, parçayı soğumaya bırak.`]);
  if (S.ay.kim === "robot") L.push(["bilgi", "Robot torcu elle kaynaktan daha çok yer ister. Mengene kollarını dikişten uzağa yatır, parçayı her seferinde aynı yere oturtan dayama koy."]);
  return L;
}
const TIP = { T: "T (köşe dikişi)", kose: "Köşe", alin: "Uç uca (alın)", bindirme: "Bindirme" };
const dikAd = (d) => `${d.no + 1}. dikiş`;

/* ---------- ekran ---------- */
const alan = (ad, ek, ne, no = "") => `<div class="al" data-no="${no}"><label>${ad}</label>${ek}<small>${ne}</small></div>`;
const sayi = (yol, v, mn, mx, st = "any") => `<input type="number" inputmode="decimal" data-y="${yol}" value="${v}" min="${mn}" max="${mx}" step="${st}">`;
const sec = (yol, v, L) => `<select data-y="${yol}">${L.map(([k, a]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${e(a)}</option>`).join("")}</select>`;
function sol() {
  const T = SABLON[S.sablon], o = olc();
  const p1 = `<div class="sek3"><button data-is="kay-el" aria-pressed="${!S.dosyaMod}">Ölçü gir</button><button data-is="kay-dosya" aria-pressed="${!!S.dosyaMod}">Dosyadan al (STEP, SolidWorks)</button></div>` + (S.dosyaMod ? `<div class="yuk" id="yuk"><b>Dosyayı buraya bırak</b><br><button class="ana" data-is="dosya">Dosya seç</button><input type="file" id="fDosya" accept=".step,.stp,.sldprt,.sldasm" hidden><p class="not" style="margin:8px 0 0">En iyisi STEP: SolidWorks'te Dosya &gt; Farklı Kaydet &gt; STEP (*.step). Parça ve montaj ikisi de olur. Tek parça .SLDPRT doğrudan okunur. Montaj .SLDASM içinde parça geometrisi bulunmaz, yalnız resmi gösterilir.</p></div><div id="dosyaBilgi">${S.dosya ? dosyaBilgi() : ""}</div>` : `<div class="sablon">${Object.entries(SABLON).map(([k, t]) => `<button data-sab="${k}" aria-pressed="${S.sablon === k}"><svg viewBox="0 0 56 44"><path d="${t.ikon}"/></svg>${t.ad}</button>`).join("")}</div>` + (S.sablon === "serbest" ? kutular() : T.alan.map((a) => alan(a.ad + (/adet|sayısı|açısı/.test(a.ad) ? "" : " (mm)"), sayi("olc." + a.k, o[a.k], a.min, a.max), a.ne, a.k)).join("")));
  const ay = S.ay, y = YONTEM[ay.yontem];
  const p2 = alan("Kim kaynatacak?", sec("ay.kim", ay.kim, [["elle", "Usta (elle)"], ["robot", "Robot"]]), "Robot her seferinde aynı ölçüde dikiş yapar ama torcu daha çok yer ister.") +
    alan("Kaynak yöntemi", sec("ay.yontem", ay.yontem, Object.entries(YONTEM).map(([k, v]) => [k, v.ad])), "Isıyı belirler. TIG aynı dikişe en çok, lazer en az ısı verir.") +
    alan("Malzeme", sec("ay.malzeme", ay.malzeme, Object.entries(MALZEME).map(([k, v]) => [k, v.ad])), "Paslanmaz ve alüminyum, normal çelikten fazla çeker.") +
    (ay.kim === "elle" ? alan("Dikiş ölçüsü", sec("ay.olculu", ay.olculu ? "1" : "", [["1", "Resimdeki gibi"], ["", "Usta büyük yapıyor"]]), "Atölyede dikiş çoğu zaman resimden bir boy büyük çıkar (%25). O zaman çekme artar.") : "") +
    alan("Makine değerleri", sec("ay.elle", ay.elle ? "1" : "", [["", "Otomatik"], ["1", "Elle gireceğim"]]), ay.elle ? "WPS'teki ya da makinedeki gerçek değerleri yazın. Sonuç daha doğru olur." : `Program dikiş ölçüsünden hesaplıyor: 1. dikişte ${nf(R?.A.dk[0]?.h.Q1 / 1000, 2)} kJ/mm.`) +
    (ay.elle ? alan("Gerilim (V)", sayi("ay.U", ay.U, 8, 60), "Makinedeki volt.") + alan("Akım (A)", sayi("ay.I", ay.I, 10, 1500), "Makinedeki amper. Yükselirse ısı ve çekme artar.") + alan("Hız (mm/dak)", sayi("ay.hiz", ay.hiz, 20, 10000), "Torcun bir dakikada aldığı yol. Hızlanınca ısı azalır.") : "") +
    `<h3>Dikişler</h3><div class="sek3"><button data-is="dik-oto" aria-pressed="${S.dikMod === "oto"}">Otomatik seç</button><button data-is="dik-elle" aria-pressed="${S.dikMod === "elle"}">Elle seç</button></div>` + (R ? R.D.map((d, i) => dikisKart(d, i)).join("") : "");
  const p3 = alan("Düzlük sınıfı", sec("sinif", S.sinif, [["E", "E (hassas)"], ["F", "F (normal)"], ["G", "G (kaba)"], ["H", "H (çok kaba)"]]), "Resimde ISO 13920 sınıfı yazar. Yazmıyorsa F bırakın. Parça ne kadar eğri kalabilir, bunu belirler.") + alan("Açı sınıfı", sec("aciS", S.aciS, [["A", "A (hassas)"], ["B", "B (normal)"], ["C", "C (kaba)"], ["D", "D (çok kaba)"]]), "Dik levhanın ne kadar yatabileceği.");
  const p4 = `<div class="sek3"><button data-is="men-oto" aria-pressed="${S.men.mod === "oto"}">Yerini program bulsun</button><button data-is="men-elle" aria-pressed="${S.men.mod === "elle"}">Ben koyacağım</button></div>` + (S.men.mod === "elle" ? `<p class="not">Parçanın üstüne tıkla: mengene eklenir. Mengeneye tekrar tıkla: silinir. Sonuç hemen değişir.</p><div class="sek3"><button data-is="ek-men" aria-pressed="${dugme === "ekle"}">Mengene koy</button><button data-is="ek-day" aria-pressed="${dugme === "dayama"}">Alt dayama koy</button><button data-is="men-bos">Hepsini kaldır</button></div>` : "") +
    alan("Torç payı (mm)", sayi("men.pay", S.men.pay, 15, 300), "Dikiş ile mengene arasındaki en az boşluk. Az olursa çekme azalır ama torç sığmaz. Elle 40-60, robotta 70-100.") + (S.men.mod === "oto" ? alan("En çok mengene", sayi("men.enCok", S.men.enCok, 2, 24, 1), "Elinizdeki mengene sayısı.") : "") + alan("Mengene gücü (kN)", sayi("men.guc", S.men.guc, 0.5, 100), "1 kN yaklaşık 100 kg demektir. Mandallı 2-3, işkence 5-10, ağır C mengene 20 kN tutar.");
  const kar = (n, ad, ic, i) => `<details class="kart" data-k="${n}" ${acik[n] ? "open" : ""}><summary>${n}. ${ad} <i>${i}</i></summary>${ic}</details>`;
  return kar(1, "Parça", p1, S.dosya ? e(S.dosya.ad) : SABLON[S.sablon].ad) + kar(2, "Kaynak", p2, `${ay.kim === "robot" ? "robot" : "elle"}, ${y.ad.split(" ")[0]}`) + kar(3, "İzin verilen eğrilik", p3, "ISO 13920-" + S.sinif) + kar(4, "Sabitleme", p4, S.men.mod === "oto" ? "otomatik" : "elle");
}
const acik = { 1: true, 2: false, 3: false, 4: false };
const kutular = () => `<p class="not">Her parça bir kutudur. x: sola uzaklık, y: öne uzaklık, z: yerden yükseklik. En ince ölçü sac kalınlığı sayılır. Parçalar birbirine değmeli.</p>` + S.kutu.map((k, i) => `<div class="kart"><div style="display:flex;gap:6px"><input data-y="kutu.${i}.ad" value="${e(k.ad)}" style="flex:1" aria-label="Parça adı"><button data-is="kutu-sil" data-i="${i}">Sil</button></div><table><tr><th>Köşe yeri</th>${["x", "y", "z"].map((c) => `<td><input type="number" style="width:100%" data-y="kutu.${i}.${c}" value="${k[c]}" aria-label="${c}"></td>`).join("")}</tr><tr><th>Boy, en, yük.</th>${["dx", "dy", "dz"].map((c) => `<td><input type="number" style="width:100%" min="0.5" data-y="kutu.${i}.${c}" value="${k[c]}" aria-label="${c}"></td>`).join("")}</tr></table></div>`).join("") + `<button data-is="kutu-ekle">+ Parça ekle</button>`;
function dikisKart(d, i) {
  const w = R.W[i], k = R.A.dk.find((x) => x.i === i), P = R.P, oto = S.dikMod === "oto", A = P[d.seg[0].A], B = P[d.seg[0].B], h = k?.h;
  let g = `<label style="display:flex;gap:6px;font-weight:700"><input type="checkbox" data-y="el.${i}.aktif" ${w.aktif ? "checked" : ""}>${i + 1}. ${TIP[d.tip]}, ${nf(d.boy, 0)} mm</label><div class="not">${e(A.ad)} (${nf(A.t)} mm) + ${e(B.ad)} (${nf(B.t)} mm)</div>`;
  if (w.aktif && oto) g += `<div>${d.tip === "alin" ? `${agizAd[w.agizTip]}${w.agizTip === "I" ? "" : `, ${w.aci}°`}, boşluk ${nf(w.bosluk)} mm` : `${nf(w.z)} mm köşe dikişi, ${w.yan === "cift" ? "iki taraf" : "tek taraf"}`}, ${h.paso} paso</div>`;
  if (w.aktif && !oto) g += d.tip === "alin" ? alan("Kaynak ağzı", sec(`el.${i}.agizTip`, w.agizTip, Object.entries(agizAd)), "V tek yüzden, X iki yüzden açılır. X ağız açılmayı yaklaşık yarıya indirir.") + (w.agizTip === "I" || w.agizTip === "U" ? "" : alan("Ağız açısı (°)", sayi(`el.${i}.aci`, w.aci, 20, 100), "Büyük açı daha çok dolgu ve daha çok çekme demektir. Genelde 60.")) + alan("Boşluk (mm)", sayi(`el.${i}.bosluk`, w.bosluk, 0, 12), "İki sac arasındaki aralık. Fazlası çekmeyi artırır.") + alan("Kök yüksekliği (mm)", sayi(`el.${i}.kok`, w.kok, 0, 20), "Ağız açılmadan bırakılan dip kısım.") + (w.agizTip === "I" ? alan("Kaç yüzden", sec(`el.${i}.yan`, w.yan, [["tek", "Tek yüz"], ["cift", "İki yüz"]]), "İki yüzden kaynak açılmayı dengeler.") : "") + alan("Dikişin yüzü", sec(`el.${i}.ters`, w.ters ? "1" : "", [["", "Üst yüz"], ["1", "Alt yüz"]]), "Sac, dikişin geniş tarafına doğru katlanır.") : alan("Dikiş ölçüsü z (mm)", sayi(`el.${i}.z`, w.z, 1, 40, 0.5), "Köşe dikişinin kenar uzunluğu. Bir boy büyütmek çekmeyi çok artırır.") + alan("Kaç taraf", sec(`el.${i}.yan`, w.yan, [["tek", "Tek taraf"], ["cift", "İki taraf"]]), "Tek tarafta dik levha dikişe doğru yatar.") + (w.yan === "tek" ? alan("Hangi taraf", sec(`el.${i}.ters`, w.ters ? "1" : "", [["", "Ön yüz"], ["1", "Arka yüz"]]), "Yatma yönünü belirler.") : "") + alan("Dolu dikiş (%)", sayi(`el.${i}.kesik`, w.kesik, 10, 100), "100 kesintisiz demektir. 40 yazarsanız boyun %40'ı kaynatılır, aralar boş kalır; çekme azalır.");
  return `<div class="kart" data-dik="${i}">${g}</div>`;
}
const agizAd = { I: "Düz (ağızsız)", V: "V ağız", YV: "Yarım V", X: "X ağız", U: "U ağız" };
const dosyaBilgi = () => { const d = S.dosya; return `${d.png ? `<img src="${d.png}" alt="Dosyadaki önizleme" style="max-width:100%;border:1px solid var(--ln);border-radius:6px">` : ""}<p><b>${e(d.ad)}</b>: ${d.govde} parça, ${d.levha.filter((p) => !p.boru).length + new Set(d.levha.filter((p) => p.boru).map((p) => p.govde)).size} levha/boru bulundu.${d.uyari ? " " + e(d.uyari) : ""}</p><div class="kay"><table><tr><th>Parça</th><th class="s">Ölçü (mm)</th></tr>${d.levha.filter((p) => !p.boru || p.boru.i === 0).slice(0, 40).map((p) => `<tr><td>${e(p.ad)}</td><td class="s">${p.boru ? `Ø${nf(p.boru.R * 2)} × ${nf(p.t)} × ${nf(p.W, 0)}` : `${nf(p.W, 0)} × ${nf(p.H, 0)} × ${nf(p.t)}`}</td></tr>`).join("")}</table></div>`; };
function sagKabuk() {
  return `<div class="sahne" id="sahne"><div id="etiket"></div><div class="durum" id="durum" role="status"></div><div class="lej"><div></div><span id="lejY"></span></div><span id="bekle" hidden>hesaplıyor...</span></div>
  <div class="kontrol"><button data-g="serbest">Serbest (tutmadan)</button><button data-g="takili">Mengeneler takılı</button><button data-g="son">Sökünce kalan</button><button class="ana" data-is="oynat">▶ Kaynağı izle</button><input type="range" id="zaman" min="0" max="1000" value="0" style="width:130px" aria-label="Kaynak ilerlemesi"><label>Abartma <input type="range" id="abart" min="-2" max="2" step="0.05" value="${Math.log2(abart)}" style="width:90px"></label><span id="abY" class="not"></span><button data-is="bak">Bakışı sıfırla</button></div>
  <div id="sonuc" aria-live="polite"></div>`;
}
function sonucHtml() {
  const { o0, o2, L } = R, n = L.filter((t) => !t.tek).length, iyi = o2.oran <= 1, az = o0.duz > 0.05 ? Math.round((1 - o2.duz / o0.duz) * 100) : 0, ac = o2.kotuAci && o2.kotuAci.mm / o2.kotuAci.sinir > o2.duz / o2.sinir ? o2.kotuAci : null, bur = R.bur.some((b) => b.oran > 0.8 && !R.P[b.pi].boru);
  const kis = R.o2.lev.filter((l) => !l.boru), kb = (kis.length ? kis : R.o2.lev).reduce((a, l) => { for (const k of l.kis) if (k.d > a.d) a = { ...k, l }; return a; }, { d: 0, L: 0 });
  const cum = n ? `${n} noktadan tut. Sökünce en çok ${ac ? `${mm(ac.mm)} yatma` : `${mm(o2.duz)} eğrilik`} kalır; izin verilen ${mm(ac ? ac.sinir : o2.sinir)}: ${iyi ? "UYGUN" : "UYGUN DEĞİL"}.` : `Mengene yok. En çok ${mm(o0.duz)} eğrilik oluşur; izin verilen ${mm(o0.sinir)}: ${iyi ? "UYGUN" : "UYGUN DEĞİL"}.`;
  const tip = R.L.filter((t) => !t.tek);
  return `<div class="cevap ${iyi && !bur ? "iyi" : iyi ? "uya" : "kot"}">${iyi ? "✓" : "✗"} ${cum}${bur ? " İnce sacda dalgalanma riski var, aşağıya bak." : ""}</div>
  <div class="kpi"><div><small>Hiç tutmazsan</small><b>${mm(o0.duz)}</b><small>en çok eğrilik</small></div><div><small>Tutup soğuyunca sökersen</small><b>${mm(o2.duz)}</b><small>${az > 0 ? `%${az} daha az` : "tutmak eğriliği azaltmıyor"}</small></div><div><small>En yüklü mengene</small><b>${R.enk < 0.1 ? "çok az" : nf(R.enk) + " kN"}</b><small>${!n ? "mengene yok" : R.enk < 0.1 ? "yalnız yerinde tutar" : `yaklaşık ${nf(Math.round(R.enk * 10.2) * 10, 0)} kg, ${mengeneTip(R.enk)}`}</small></div><div><small>Boydan kısalma</small><b>${mm(kb.d)}</b><small>${nf(kb.L, 0)} mm'de. Sacı bu kadar uzun kes</small></div></div>
  <div class="iki" style="margin-top:8px"><div class="kart"><h2>Mengene yerleri</h2><div class="kay"><table><tr><th>No</th><th>Parça</th><th>Yeri</th><th class="s">Kuvvet</th><th>Ne ile</th></tr>${tip.map((t) => `<tr><td><b>${t.no}</b></td><td>${e(R.P[t.pi].ad)}</td><td>${yer(t)}</td><td class="s">${kuv(t)}</td><td>${mengeneTip(Math.abs(t.R) / 1000)}</td></tr>`).join("") || '<tr><td colspan="5">Mengene yok.</td></tr>'}</table></div>${R.L.some((t) => t.tek) ? '<p class="not" style="margin-top:6px">Mavi takozlar: dikişin altı orada tablaya oturmalı.</p>' : ""}</div>
  <div class="kart"><h2>Ne yapmalı?</h2>${R.oneri.length ? R.oneri.map(([s, m]) => `<div class="cevap ${s === "bilgi" ? "" : s}" style="font-size:14px;font-weight:500;margin:4px 0;padding:6px 10px;${s === "bilgi" ? "background:var(--anaz)" : ""}">${e(m)}</div>`).join("") : "<p>Ek önlem gerekmiyor. Soğumadan sökme.</p>"}<button data-is="kiyas">Seçenekleri karşılaştır</button><div id="kiyas"></div></div></div>
  <div class="kart"><h2>Dikişlerin hesabı</h2><div class="kay"><table><tr><th>Dikiş</th><th class="s">Isı (kJ/mm)</th><th class="s">Paso</th><th class="s">Serbest açı</th><th class="s">Tutunca kalan</th><th class="s">Enine çekme</th><th class="s">Büzülme kuvveti</th></tr>${R.A.dk.map((k, j) => `<tr><td>${k.i + 1}. ${TIP[k.d.tip]}</td><td class="s">${nf(k.h.Q1 / 1000, 2)}</td><td class="s">${k.h.paso}</td><td class="s">${nf((k.h.aci * 180) / Math.PI, 2)}°</td><td class="s">${nf((k.h.aci * R.g.sonOran[j] * 180) / Math.PI, 2)}°</td><td class="s">${mm(k.h.S)}</td><td class="s">${nf(k.h.F / 1000, 0)} kN</td></tr>`).join("")}</table></div></div>`;
}

/* ---------- çizdirme ---------- */
let zamanl = 0;
function yenile(bekle = 260) { clearTimeout(zamanl); const b = $("#bekle"); if (b) b.hidden = false; zamanl = setTimeout(() => { calis(); }, bekle); }
function calis() {
  const odakY = document.activeElement?.dataset?.y; durdur();
  try { menSay = 9; hesapla(); menSay = R.L.filter((t) => !t.tek).length; if (menSay < 3) R.t1 = R.A.temizle(R.g.u); hata = null; } catch (x) { hata = x.message || String(x); }
  depo.yaz(); if (sek !== "program") return;
  const b = $("#bekle"); if (b) b.hidden = true;
  solCiz(odakY);
  if (hata) { $("#sonuc").innerHTML = `<div class="cevap kot">${e(hata)}</div>`; return; }
  sahne.kur(R.A.M, R.D, R.W); goster(); $("#sonuc").innerHTML = sonucHtml();
}
let hata = null;
function solCiz(odakY) { const s = $("#sol"); if (!s) return; const el = document.activeElement, sp = el?.type === "text" ? el.selectionStart : null; s.innerHTML = sol(); if (odakY) { const x = $(`[data-y="${odakY}"]`, s); if (x) { x.focus({ preventScroll: true }); if (sp !== null && x.setSelectionRange) try { x.setSelectionRange(sp, sp); } catch { /* sayı kutusu */ } } } }
const otoAbart = (t) => { let m = 0; for (let i = 0; i < t.length; i += 3) m = Math.max(m, Math.hypot(t[i], t[i + 1], t[i + 2])); return m; };
function goster() {
  if (!R || !sahne) return; const t = gor === "serbest" ? R.t0 : gor === "takili" ? R.t1 : R.t2, m0 = Math.max(otoAbart(R.t0), 1e-3), k = Math.min(((0.09 * sahne.capi) / m0) * abart, 400);
  R.enb = m0; const n = R.L.filter((x) => !x.tek).length;
  const olcC = [], T = SABLON[S.sablon]; if (!S.dosya && gor === "serbest" && T.cizgi) { const o = olc(), c = T.cizgi(o); for (const a of T.alan) if (c[a.k]) olcC.push({ p0: c[a.k][0], p1: c[a.k][1], m: `${a.ad.split(" ").slice(-1)[0] === "yeri" ? "Yer" : kisa(a.ad)} ${nf(o[a.k])}`, sec: odak === a.k }); }
  const et = []; R.D.forEach((d, i) => { if (!R.W[i].aktif) return; const c = d.seg[0], q = M.yerel(R.P[c.A], V.add(c.p0, V.mul(V.sub(c.p1, c.p0), 0.5))); et.push({ pi: c.A, a: q[0], b: q[1], m: `${i + 1}. dikiş`, s: "ek", kay: [0, 0, sahne.capi * 0.02] }); });
  if (S.dosya && gor !== "serbest") for (const pi of new Set(R.L.map((x) => x.pi))) et.push({ pi, a: 0, b: 0, m: "0", s: "es" });
  sahne.I = { men: gor === "takili" ? R.L : [], et, olc: olcC }; sahne.guncel(t, k, m0);
  $$("[data-g]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === gor && !anim)); $("#lejY").textContent = `0 — ${mm(m0)} yer değiştirme`; $("#abY").textContent = `${nf(k, 0)} kat büyütülmüş`;
  $("#durum").textContent = gor === "serbest" ? `Tutmazsan böyle çeker: ${mm(R.o0.duz)} eğrilik` : gor === "takili" ? (n ? `${n} mengene takılı, kaynak bitti` : "Mengene yok") : `Soğudu, söküldü: ${mm(R.o2.duz)} eğrilik kaldı`;
}
const kisa = (s) => ({ "Dikiş boyu": "Boy", "Taban genişliği": "En", "Taban kalınlığı": "Kalınlık", "Dik levha yüksekliği": "Yükseklik", "Dik levhanın yeri": "Yer" })[s] || s;
/* Kaynağı izle: her parça dikişin çözümü sırayla eklenir */
function animHazir() {
  if (R.an) return R.an; const A = R.A, K = R.K.filter((_, i) => !R.K[i].tek || Math.abs(R.g.R[i]) > 1), n = K.length, C = K.map((p) => K.map((q) => A.deger(p, q.u)));
  const coz = (g) => { if (!n) return []; const m = C.map((r, i) => [...r.map((v, j) => (i === j ? v * (1 + 1e-9) : v)), g[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k; [m[i], m[p]] = [m[p], m[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = m[k][i] / m[i][i]; if (f) for (let j = i; j <= n; j++) m[k][j] -= f * m[i][j]; } } return m.map((r, i) => r[n] / r[i]); };
  R.an = R.sira.map((s) => { const k = A.dk[s.j], d = k.dil[s.i], r = R.g.oran[s.j], u = new Float64Array(A.M.ND); for (let i = 0; i < u.length; i++) u[i] = d.uSF[i] + r * d.uT[i]; const l = coz(K.map((p) => A.deger(p, u))); K.forEach((p, q) => { for (let i = 0; i < u.length; i++) u[i] -= l[q] * p.u[i]; }); return { s, u: sade(u, A), p: d.pp }; }); return R.an;
}
function kare(z) {
  const L = animHazir(), n = L.length, kay = 0.78, t = new Float64Array(R.t1.length), x = Math.min(1, z / kay) * n; let tor = null, yazi = "";
  for (let i = 0; i < n; i++) { const w = Math.max(0, Math.min(1, x - i)); if (!w) break; const u = L[i].u; for (let q = 0; q < t.length; q++) t[q] += w * u[q]; if (w < 1 || i === n - 1) { const p = L[i].p[0], s = L[i].s; tor = V.add(p.p1, V.mul(V.sub(p.p0, p.p1), w)); yazi = `${s.j + 1 > R.A.dk.length ? "" : R.A.dk[s.j].i + 1}. dikiş, sıra ${i + 1}/${n}`; } }
  let men = R.L; if (z >= kay && z < 0.9) { tor = null; yazi = "Soğuyor. Mengeneleri sökme!"; } if (z >= 0.9) { const k = (z - 0.9) / 0.1; for (let q = 0; q < t.length; q++) t[q] = R.t1[q] * (1 - k) + R.t2[q] * k; men = []; tor = null; yazi = `Söküldü: ${mm(R.o2.duz)} eğrilik kaldı`; }
  const s = Math.min(((0.09 * sahne.capi) / R.enb) * abart, 400), et = L.slice(0, Math.ceil(x)).filter((_, i) => z < 0.9).map((a, i) => { const p = a.p[0], q = M.yerel(R.P[p.plaka], V.mul(V.add(p.p0, p.p1), 0.5)); return { pi: p.plaka, a: q[0], b: q[1], m: i + 1, s: "ek", kay: [0, 0, sahne.capi * 0.02] }; });
  sahne.I = { men, et, torc: tor && V.add(tor, [0, 0, 4]) }; sahne.guncel(t, s, R.enb); $("#durum").textContent = yazi; $("#zaman").value = Math.round(z * 1000);
}
function oynat() { if (anim) { durdur(); goster(); return; } if (!R || hata) return; animHazir(); const sure = Math.min(26000, 5000 + R.sira.length * 850); let b0 = null, z0 = +$("#zaman").value / 1000; if (z0 > 0.98) z0 = 0; const f = (t) => { if (!anim) return; b0 ??= t; const z = Math.min(1, z0 + (t - b0) / sure); kare(z); if (z < 1) anim = requestAnimationFrame(f); else { anim = null; dugmeY(); } }; anim = requestAnimationFrame(f); dugmeY(); }
const durdur = () => { if (anim) cancelAnimationFrame(anim); anim = null; dugmeY(); }, dugmeY = () => { const b = $('[data-is="oynat"]'); if (b) b.textContent = anim ? "■ Durdur" : "▶ Kaynağı izle"; if (anim) $$("[data-g]").forEach((x) => x.setAttribute("aria-pressed", false)); };

/* ---------- karşılaştırma ---------- */
function kiyasla() {
  const kay = kop({ ...S, dosya: null }), dosya = S.dosya, L = [["Şimdiki seçim", () => {}]], D = R.A.dk, r0 = R;
  const elAyar = (f) => () => { const w = R0w.map((x) => ({ ...x })); w.forEach((x, i) => f(x, r0.D[i])); S.dikMod = "elle"; S.el = Object.fromEntries(w.map((x, i) => [i, x])); }, R0w = r0.W;
  if (D.some((k) => k.d.tip === "T" && k.w.yan === "cift")) L.push(["Tek taraftan kaynat", elAyar((x, d) => d.tip === "T" && (x.yan = "tek"))]); else if (D.some((k) => k.d.tip === "T" && !k.d.boruMu)) L.push(["İki taraftan kaynat", elAyar((x, d) => d.tip === "T" && (x.yan = "cift"))]);
  if (D.some((k) => k.d.tip === "alin" && k.w.agizTip === "V")) L.push(["X ağız aç", elAyar((x, d) => { if (d.tip === "alin") { x.agizTip = "X"; x.kok = Math.min(2, x.kok || 1); } })]);
  if (D.some((k) => k.d.tip !== "alin")) L.push(["Dikişi 2 mm büyüt", elAyar((x, d) => d.tip !== "alin" && (x.z += 2))], ["%50 kesik dikiş", elAyar((x, d) => d.tip !== "alin" && (x.kesik = 50))]);
  L.push(["Mengeneleri 2 kat uzağa koy", () => { S.men = { ...S.men, mod: "oto", pay: S.men.pay * 2 }; }], ["Lazer ile kaynat", () => { S.ay = { ...S.ay, yontem: "lazer", elle: false }; }]);
  const h = L.map(([ad, f]) => { S = { ...kop(kay), dosya }; f(); try { hesapla(); return [ad, R.o0.duz, R.o2.duz, R.o2.oran <= 1]; } catch { return null; } }).filter(Boolean); S = { ...kay, dosya }; R = r0;
  $("#kiyas").innerHTML = `<table style="margin-top:6px"><tr><th>Seçenek</th><th class="s">Tutmadan</th><th class="s">Tutup sökünce</th><th></th></tr>${h.map((r) => `<tr><td>${r[0]}</td><td class="s">${mm(r[1])}</td><td class="s"><b>${mm(r[2])}</b></td><td>${r[3] ? "✓" : "✗"}</td></tr>`).join("")}</table>`;
}

/* ---------- dosya yükleme ---------- */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function occt() {
  const g = window.__OCCT || (window.parent !== window && (() => { try { return window.parent.__OCCT; } catch { return null; } })()); let js, wasm;
  if (g) { const ac = async (x) => new Uint8Array(await new Response(new Blob([b64(x)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); js = new TextDecoder().decode(await ac(g.js)); wasm = await ac(g.wasm); }
  else { const al = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error("STEP okuyucu yüklenemedi, internet bağlantısını denetleyin."); return r; }; js = await (await al("/vendor/occt-import-js.js")).text(); wasm = new Uint8Array(await (await al("/vendor/occt-import-js.wasm")).arrayBuffer()); }
  const f = new Function(js + "\nreturn occtimportjs;")(); return f({ wasmBinary: wasm });
}
let okuyucu = null;
async function dosyaAl(f) {
  if (!f) return; const b = $("#bekle"), bil = $("#dosyaBilgi"); b.textContent = "dosya okunuyor..."; b.hidden = false; await new Promise((r) => setTimeout(r, 30));
  try {
    const uz = f.name.split(".").pop().toLowerCase(), buf = await f.arrayBuffer(); let G, png = null, uyari = "";
    if (uz === "step" || uz === "stp") { okuyucu ||= occt(); const o = await okuyucu.catch((x) => { okuyucu = null; throw x; }), r = o.ReadStepFile(new Uint8Array(buf), { linearUnit: "millimeter", linearDeflectionType: "bounding_box_ratio", linearDeflection: 0.002, angularDeflection: 0.35 }); if (!r?.success || !r.meshes.length) throw new Error("STEP dosyası okunamadı. SolidWorks'te AP214 ya da AP203 olarak yeniden kaydedin."); G = occtGovde(r); }
    else if (uz === "sldprt" || uz === "sldasm") { const r = await solidworksOku(buf); if (r.png) png = await new Promise((c) => { const o = new FileReader(); o.onload = () => c(o.result); o.readAsDataURL(new Blob([r.png], { type: "image/png" })); }); if (uz === "sldasm" || r.eski || !r.yuz?.length) { bil.innerHTML = `${png ? `<img src="${png}" alt="Dosyadaki önizleme" style="max-width:100%;border:1px solid var(--ln);border-radius:6px">` : ""}<div class="cevap uya" style="font-size:14px">${uz === "sldasm" ? "Montaj dosyasında parçaların ölçüsü bulunmaz, yalnız resmi okunabildi." : "Bu SolidWorks dosyasındaki geometri okunamadı."} SolidWorks'te Dosya &gt; Farklı Kaydet &gt; STEP seçip o dosyayı yükleyin.</div>`; b.hidden = true; return; } G = govdeleme(r.yuz); uyari = "SolidWorks'ün ekran görüntü verisinden okundu, ölçüleri aşağıdan denetleyin."; }
    else throw new Error("Bu dosya türü okunmuyor. STEP (.step, .stp) ya da .SLDPRT seçin.");
    if (G.length > 60) throw new Error(`Dosyada ${G.length} parça var. En çok 60 parça hesaplanır; cıvata ve küçük parçaları gizleyip yeniden kaydedin.`);
    const lev = G.flatMap((g, i) => { const l = levhalaraAyir(g, i); return l.map((p, k) => ({ ...p, ad: g.ad + (l.filter((x) => !x.boru).length > 1 && !p.boru ? ` / ${k + 1}` : "") })); });
    if (!lev.length) throw new Error("Dosyada levha ya da boru bulunamadı."); const kutu = lev.filter((p) => p.kutu).length; if (kutu) uyari += ` ${kutu} parça levha değil, dolu blok olarak alındı.`;
    // tabana indir, en geniş levha yatsın
    const en = lev.filter((p) => !p.boru).sort((a, b) => b.W * b.H - a.W * a.H)[0]; if (en) { const n = V.nrm(V.cross(en.u, en.v)); if (Math.abs(n[2]) < 0.95) { const X = en.u, Z = V.mul(n, 1), Y = V.cross(Z, X), d = (v) => [V.dot(v, X), V.dot(v, Y), V.dot(v, Z)]; for (const p of lev) { p.o = d(p.o); p.u = d(p.u); p.v = d(p.v); if (p.boru) p.boru = { ...p.boru, mer: d(p.boru.mer), ek: d(p.boru.ek) }; } } }
    if (M.temaslar(M.hazirla(lev)).filter((c) => !c.ic).length === 0 && G.length < 2) uyari += " Tek gövde olduğu için kaynak yeri yok. Kaynaklı parçayı montaj ya da çok gövdeli parça olarak kaydedin.";
    S.dosya = { ad: f.name, levha: lev, govde: G.length, png, uyari }; S.el = {}; S.men.liste = []; bil.innerHTML = dosyaBilgi(); if (sahne) sahne.kam = null; calis();
  } catch (x) { bil.innerHTML = `<div class="cevap kot" style="font-size:14px">${e(x.message || x)}</div>`; } finally { b.hidden = true; b.textContent = "hesaplıyor..."; }
}

/* ---------- rapor ---------- */
const bugun = () => new Date().toLocaleDateString("tr-TR");
function resimler() {
  const g0 = gor, a = {}; durdur(); const ac = !sahne; if (ac) return null; for (const k of ["serbest", "takili", "son"]) { gor = k; goster(); if (k === "takili") sahne.guncel(new Float64Array(R.t0.length), 1, R.enb); a[k] = sahne.resim(); }
  // kaynak sırası
  const L = animHazir(), et = L.map((x, i) => { const p = x.p[0], q = M.yerel(R.P[p.plaka], V.mul(V.add(p.p0, p.p1), 0.5)); return { pi: p.plaka, a: q[0], b: q[1], m: i + 1, s: "ek", kay: [0, 0, sahne.capi * 0.02] }; }); sahne.I = { men: [], et, olc: [] }; sahne.guncel(new Float64Array(R.t0.length), 1, R.enb); a.sira = sahne.resim(); gor = g0; goster(); return a;
}
function adimlar() {
  const n = R.L.filter((t) => !t.tek).length, p = punta(), k = R.sira.length, ter = R.tersAci, L = ["Kaynak yerini temizle: pas, yağ, boya, nem kalmasın."];
  if (R.L.some((t) => t.tek)) L.push("Parçayı düz tablaya koy. Dikişin altı (mavi takozlar) tablaya otursun, altında boşluk kalmasın.");
  if (R.o2.oran > 1 && ter.mm > 0.4 && ter.k.d.tip !== "kose") L.push(`Dikişin altına lama koy, kenarları ${mm(ter.mm)} aşağıda kalacak şekilde ters eğ.`);
  L.push(`Punta at: her punta ${p.boy} mm uzun, araları ${p.ara} mm. Önce ortayı, sonra uçları puntala.`);
  if (n) L.push(`${n} mengeneyi resimdeki yerlere tak ve sık. Dikişe en az ${nf(S.men.pay, 0)} mm uzak dursun.`);
  L.push(`Resimdeki sırayla kaynat: 1'den ${k}'${sonEk(k)} kadar. Her parçayı ilerlediğin yönün tersine çek${R.A.dk.some((x) => x.w.yan === "cift" && x.d.tip !== "alin") ? ", her parçada iki yüzü art arda kaynat" : ""}.`);
  if (R.A.dk.some((x) => x.h.paso > (x.w.yan === "cift" ? 2 : 1))) L.push("Çok pasolu dikişte her pasodan sonra cürufu temizle, tüm boyu aynı kata getirmeden üst pasoya geçme.");
  L.push("Bekle. Elle dokunacak kadar soğumadan mengeneyi sökme."); L.push(`Mengeneleri ortadan uçlara doğru sök. Cetvelle ölç: eğrilik en çok ${mm(R.o2.sinir)} olabilir${R.o2.kotuAci ? `, dik levha ${nf(R.o2.kotuAci.kol, 0)} mm'de en çok ${mm(R.o2.kotuAci.sinir)} yatabilir` : ""}.`);
  return L;
}
const sonEk = (n) => { const s = String(n), b = +s.at(-1); if (n % 100 === 0) return "e"; if (b === 0) return { 1: "a", 2: "ye", 3: "a", 4: "a", 5: "ye", 6: "a", 7: "e", 8: "e", 9: "a" }[+s.at(-2)]; return ["", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"][b]; };
const parcaAd = () => S.dosya?.ad || SABLON[S.sablon].ad;
function bloklar(r, tam = true) {
  const o2 = R.o2, n = R.L.filter((t) => !t.tek), B = [["h1", "Kaynak çekmesi ve sabitleme"], ["p", `${parcaAd()} · ${bugun()} · ${S.ay.kim === "robot" ? "Robot kaynağı" : "Elle kaynak"} · ${YONTEM[S.ay.yontem].ad} · ${MALZEME[S.ay.malzeme].ad}`], ["p", o2.oran <= 1 ? `Sonuç: UYGUN. ${n.length} noktadan tutulup soğuyunca sökülürse en çok ${mm(o2.duz)} eğrilik kalır (izin verilen ${mm(o2.sinir)}, ISO 13920-${S.sinif}).` : `Sonuç: UYGUN DEĞİL. ${mm(o2.duz)} eğrilik kalıyor, izin verilen ${mm(o2.sinir)} (ISO 13920-${S.sinif}). Aşağıdaki önlemleri uygulayın.`, 1]];
  if (r) B.push(["h2", "Mengeneleri buraya tak"], ["resim", ...r.takili, "Mengene yerleri"]);
  if (n.length) B.push(["tablo", ["No", "Parça", "Yeri", "Kuvvet", "Ne ile"], n.map((t) => [String(t.no), R.P[t.pi].ad, yer(t), kuv(t), mengeneTip(Math.abs(t.R) / 1000)])]);
  B.push(["h2", "Yapılacaklar"], ...adimlar().map((x) => ["li", x, 1])); if (r) B.push(["h2", "Kaynak sırası"], ["resim", ...r.sira, "Kaynak sırası"]);
  B.push(["h2", "Dikişler"], ["tablo", ["Dikiş", "Boy", "Ölçü", "Paso", "Isı", "Akım / gerilim / hız"], R.A.dk.map((k) => [`${k.i + 1}. ${TIP[k.d.tip]}`, nf(k.d.boy, 0) + " mm", dikOlcu(k), String(k.h.paso), nf(k.h.Q1 / 1000, 2) + " kJ/mm", makine(k)])]);
  if (!tam) return B;
  B.push(["sayfa"], ["h1", "Hesap ayrıntısı"]); if (r) B.push(["h2", "Hiç tutulmazsa"], ["resim", ...r.serbest, "Serbest çekme"], ["h2", "Tutulup soğuyunca sökülürse"], ["resim", ...r.son, "Sökünce kalan"]);
  B.push(["tablo", ["Ölçü", "Tutmadan", "Tutup sökünce", "İzin verilen"], [...R.o2.lev.filter((l) => !l.boru).map((l) => { const l0 = R.o0.lev.find((x) => x.pi === l.pi); return [`${l.uye.map((i) => R.P[i].ad).join(" + ")} düzlüğü`, mm(l0.duz), mm(l.duz), mm(l.sinir)]; }), ...R.A.dk.map((k, j) => (R.o2.aci[j] ? [`${k.i + 1}. dikişte diklik`, mm(R.o0.aci[j].mm), mm(R.o2.aci[j].mm), mm(R.o2.aci[j].sinir)] : null)).filter(Boolean)]]);
  B.push(["tablo", ["Dikiş", "Serbest açı", "Tutunca kalan açı", "Enine çekme", "Büzülme kuvveti"], R.A.dk.map((k, j) => [`${k.i + 1}. ${TIP[k.d.tip]}`, nf((k.h.aci * 180) / Math.PI, 2) + "°", nf((k.h.aci * R.g.sonOran[j] * 180) / Math.PI, 2) + "°", mm(k.h.S), nf(k.h.F / 1000, 0) + " kN"])]);
  B.push(["h2", "Öneriler"], ...(R.oneri.length ? R.oneri.map((o) => ["li", o[1], 2]) : [["p", "Ek önlem gerekmiyor."]]));
  B.push(["h2", "Standartlar"], ["tablo", ["Standart", "Konusu", "Bu hesapta"], STANDART.map((s) => [s[0], s[1], s[2]])], ["h2", "Kaynaklar"], ...Object.values(KAYNAK).map((k) => ["li", `${k[0]}: ${k[1]}`, 3]), ["p", "Çekme hesabı yayımlanmış ölçümlere dayanan bir tahmindir; ölçümler aynı koşulda bile %10-30 oynar. Seri işe başlamadan önce bir deneme parçası kaynatıp ölçün."]);
  return B;
}
const dikOlcu = (k) => (k.d.tip === "alin" ? `${agizAd[k.w.agizTip]}${/[VX]/.test(k.w.agizTip) ? ` ${nf(k.w.aci, 0)}°` : ""}, boşluk ${nf(k.w.bosluk)}` : `z ${nf(k.w.z)} mm, ${k.w.yan === "cift" ? "iki taraf" : "tek taraf"}${k.w.kesik < 100 ? `, %${nf(k.w.kesik, 0)} dolu` : ""}`);
const makine = (k) => { if (S.ay.elle) return `${nf(S.ay.I, 0)} A / ${nf(S.ay.U)} V / ${nf(S.ay.hiz, 0)} mm/dak`; const y = YONTEM[S.ay.yontem], q = k.h.z <= 3 ? 0.45 : k.h.z <= 4 ? 0.65 : k.h.z <= 5 ? 0.82 : 1, I = Math.round((y.I * q) / 10) * 10, U = Math.round(y.U * (0.7 + 0.3 * q)), h = (U * I * 60) / k.h.Qark; return `örnek: ${I} A / ${U} V / ${nf(Math.round(h / 10) * 10, 0)} mm/dak`; };
const htmlB = (B) => { let g = "", li = 0; for (const b of B) { if (li && (b[0] !== "li" || b[2] !== li)) { g += "</ol>"; li = 0; } if (b[0] === "h1") g += `<h2>${e(b[1])}</h2>`; else if (b[0] === "h2") g += `<h3>${e(b[1])}</h3>`; else if (b[0] === "p") g += `<p>${b[2] ? "<b>" : ""}${e(b[1])}${b[2] ? "</b>" : ""}</p>`; else if (b[0] === "li") { if (!li) { g += "<ol>"; li = b[2]; } g += `<li>${e(b[1])}</li>`; } else if (b[0] === "resim") g += `<img src="${b[1]}" alt="${e(b[4])}" style="width:100%;max-width:900px">`; else if (b[0] === "tablo") g += `<div class="kay"><table><thead><tr>${b[1].map((x) => `<th>${e(x)}</th>`).join("")}</tr></thead><tbody>${b[2].map((r) => `<tr>${r.map((x) => `<td>${e(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; else if (b[0] === "sayfa") g += '<div class="sayfa"></div>'; } return g + (li ? "</ol>" : ""); };
let sonResim = null;
async function hazirRapor() { if (hata) { alert(hata); return null; } if (sek !== "program") { sekme("program"); await new Promise((r) => setTimeout(r, 350)); } if (!R || hata) { alert(hata || "Hesap hazır değil."); return null; } return (sonResim = resimler()); }
const dosyaAdi = (u) => `kaynak-sabitleme-${parcaAd().toLocaleLowerCase("tr-TR").replace(/\.[^.]+$/, "").replace(/[çğıöşü]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c]).replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "")}.${u}`;
function excel(r) {
  const G = [["Hesap tablosu: sarı hücreleri değiştirin, sonuç kendiliğinden yenilenir"].map((v) => ({ v, s: 3 })), [], ["Dikiş", "Tür (kose / alin)", "Çeken sac t (mm)", "Dolgu alanı, bir yan (mm²)", "Kaç yan", "Bir yanda paso", "Özgül ısı (J/mm³)", "Verim k", "Paso ısısı Q (J/mm)", "Q/t² (J/mm³)", "Bir paso açısı (°)", "Serbest açı (°)", "Tutma oranı", "Kalan açı (°)", "Enine çekme (mm)", "Büzülme kuvveti (kN)"].map((v) => ({ v, s: 1 }))];
  const y = YONTEM[S.ay.yontem], m = MALZEME[S.ay.malzeme];
  R.A.dk.forEach((k, j) => { const r0 = G.length + 1, al = k.d.tip === "alin", yan = !al && k.w.yan === "cift" ? 2 : 1, ps = k.h.paso / yan, Ay = k.h.Aw / yan, oz = k.h.Qark / (Ay / ps), kes = al ? 1 : (k.w.kesik || 100) / 100, aci = (k.h.aci * 180) / Math.PI;
    G.push([{ v: `${k.i + 1}. ${TIP[k.d.tip]}` }, { v: al ? "alin" : "kose", s: 7 }, { v: k.h.h, s: 2 }, { v: +Ay.toFixed(2), s: 2 }, { v: yan, s: 2 }, { v: ps, s: 2 }, { v: +oz.toFixed(2), s: 2 }, { v: y.k, s: 2 }, { f: `D${r0}/F${r0}*G${r0}*H${r0}`, v: k.h.Q1 }, { f: `I${r0}/C${r0}^2`, v: k.h.x, s: 4 },
      { f: al ? `IF(J${r0}<=$B$${"ESIK"},MIN($B$${"EGIM"}*J${r0},$B$${"TEPE"}),MAX(0.35*$B$${"TEPE"},$B$${"TEPE"}*(1-(J${r0}-$B$${"ESIK"})/(1.1*$B$${"ESIK"}))))` : `IF(J${r0}>=$B$${"ESIK"},$B$${"TEPE"},MIN($B$${"EGIM"}*J${r0},$B$${"TEPE"}))`, v: 0, s: 5 }, al ? { v: +aci.toFixed(3), s: 2 } : { f: `K${r0}*E${r0}*F${r0}*${kes}`, v: aci, s: 5 }, { v: +R.g.sonOran[j].toFixed(3), s: 2 }, { f: `L${r0}*M${r0}`, v: aci * R.g.sonOran[j], s: 5 }, al ? { f: `0.2*D${r0}/C${r0}+0.05*${k.w.bosluk}`, v: k.h.S, s: 5 } : { f: `E${r0}*F${r0}*IF(J${r0}<=6.27,0.00116*I${r0}/C${r0},C${r0}*(0.000144*(MIN(J${r0},20)^2-MIN(J${r0},20))+0.0025))*${kes}`, v: k.h.S, s: 5 }, { f: `0.2*I${r0}*E${r0}*F${r0}*${kes}*${+m.tendon.toFixed(3)}`, v: k.h.F / 1000, s: 4 }]); });
  G.push([]); const s = G.length + 1; G.push([{ v: "Malzeme: açı eğimi (° / J/mm³)", s: 6 }, { v: m.slope, s: 2 }, { v: "Ölçümlerden. Çelik 0,155; paslanmaz 0,29; alüminyum 0,81" }], [{ v: "Eşik Q/t²", s: 6 }, { v: m.esik, s: 2 }, { v: "Köşe dikişinde bu değerden sonra açı artmaz" }], [{ v: "En büyük paso açısı (°)", s: 6 }, { v: m.tepe, s: 2 }], [], [{ v: "Uç uca (alın) dikişte serbest açı paso paso hesaplanır; tablodaki değer programdan gelir. Bu tablo eğrinin tepesini düz çizgiyle yaklaştırır, programla arasında en çok %10 fark olabilir." }]);
  for (const r1 of G) for (const c of r1) if (c?.f) c.f = c.f.replace(/ESIK/g, s + 1).replace(/EGIM/g, s).replace(/TEPE/g, s + 2);
  G.slice(3, 3 + R.A.dk.length).forEach((r1, j) => { const x = r1[9].v; r1[10].v = R.A.dk[j].d.tip !== "alin" ? M.aciKose(x, m) : x <= m.esik ? Math.min(m.slope * x, m.tepe) : Math.max(0.35 * m.tepe, m.tepe * (1 - (x - m.esik) / (1.1 * m.esik))); });
  const o2 = R.o2, b = (v) => ({ v, s: 1 }), O = [[{ v: "Kaynak çekmesi ve sabitleme", s: 3 }], [parcaAd(), bugun()], [{ v: o2.oran <= 1 ? "UYGUN" : "UYGUN DEĞİL", s: 6 }], [], [b("Ölçü"), b("Tutmadan (mm)"), b("Tutup sökünce (mm)"), b("İzin verilen (mm)")], ...o2.lev.filter((l) => !l.boru).map((l) => [`${l.uye.map((i) => R.P[i].ad).join(" + ")} düzlüğü`, R.o0.lev.find((x) => x.pi === l.pi).duz, l.duz, l.sinir]), ...R.A.dk.map((k, j) => (o2.aci[j] ? [`${k.i + 1}. dikişte diklik`, R.o0.aci[j].mm, o2.aci[j].mm, o2.aci[j].sinir] : null)).filter(Boolean), [], [{ v: "Öneriler", s: 6 }], ...R.oneri.map((x) => [x[1]])];
  return xlsx([{ ad: "Özet", gen: [46, 18, 20, 18], satir: O, resim: r && [...r.takili, O.length + 1] }, { ad: "Mengeneler", gen: [8, 24, 46, 14, 14, 24], satir: [["No", "Parça", "Yeri", "Kuvvet (kN)", "Yaklaşık kg", "Ne ile"].map(b), ...R.L.filter((t) => !t.tek).map((t) => [{ v: t.no, s: 0 }, R.P[t.pi].ad, yer(t), Math.round(Math.abs(t.R) / 100) / 10, { f: `ROUND(D${t.no + 1}*102,-1)`, v: Math.round((Math.round(Math.abs(t.R) / 100) / 10) * 10.2) * 10, s: 0 }, mengeneTip(Math.abs(t.R) / 1000)])] }, { ad: "Hesap", gen: [30, 14, 14, 14, 9, 9, 11, 9, 12, 11, 11, 11, 10, 11, 11, 13], satir: G }, { ad: "Yapılacaklar", gen: [6, 110], satir: [[b("Sıra"), b("İş")], ...adimlar().map((x, i) => [{ v: i + 1, s: 0 }, x])], resim: r && [...r.sira, adimlar().length + 2] }, { ad: "Parçalar", gen: [34, 14, 14, 14], satir: [["Parça", "Boy (mm)", "En (mm)", "Kalınlık (mm)"].map(b), ...R.P.filter((p) => !p.boru || p.boru.i === 0).map((p) => [p.ad, p.W, p.boru ? 2 * p.boru.R : p.H, p.t])] }, { ad: "Kaynaklar", gen: [90, 90], satir: [[b("Kaynak"), b("Adres")], ...Object.values(KAYNAK)] }]);
}

/* ---------- sağlama ---------- */
export function saglama() {
  const c = MALZEME.celik, d = (r) => (r * Math.PI) / 180, ge = (x) => M.aciKose(x, c), S1 = [];
  const ek = (ad, bizim, ol, bir, k, not = "") => S1.push({ ad, bizim, ol, bir, k, not });
  ek("8 mm T birleşim, 745 J/mm: kenar kalkması", d(ge(745 / 64)) * 150, 3.99, "mm", "loose", "Yayındaki bilgisayar analizi. Aynı yayında serbest kenarda yaklaşık 7,5 mm ölçüm de geçiyor, iki değer arasındaki fark açıklanmamış"); ek("12 mm T birleşim, 1491 J/mm: kenar kalkması", d(ge(1491 / 144)) * 150, 3.93, "mm", "loose", "Yayındaki bilgisayar analizi"); ek("12 mm T birleşim, ince dikiş (Q/t² = 5,3)", d(ge(5.3)) * 150, 1.73, "mm", "loose", "Yayındaki bilgisayar analizi; program güvenli tarafta");
  const Q9 = (0.8 * 270 * 29 * 60) / 400; ek("9 mm köşe kaynağı, 270 A 29 V 400 mm/dak: kenar kalkması", d(ge(Q9 / 81)) * 250, 6.5, "mm", "osaka", "Ölçülen şekilden geri hesap"); ek("Aynı parçada açı", d(ge(Q9 / 81)) * 1000, 24, "mrad", "osaka");
  for (const [Q, n, o] of [[1.6, 11, 6.9], [1.3, 12, 6.9], [1.0, 16, 7.5], [0.7, 22, 7.3]]) { const A = M.agiz("V", 28, 4, 50, 0).Aw; ek(`28 mm V ağız, ${n} paso, ${nf(Q)} kJ/mm: toplam açı`, M.aciAlin({ tip: "V", t: 28, g: 4, aci: 50, kok: 0, Qpaso: Q * 1000, Apaso: A / n, m: c }).aci, o, "°", "seong", "Deneyde ölçüldü"); }
  ek("6,3 mm DH-36 uç uca, 1,64 kJ/mm: enine çekme", M.alinEnine(1640 * 0.8, 6.31), 0.46, "mm", "aws", "Deneyde ölçüldü. Yayımlanmış formül ince ve sert sacda yüksek verir");
  
  // çözücünün kiriş formülüyle denetimi
  const L = 3000, P = M.hazirla([{ ad: "", o: [0, -75, 0], u: [1, 0, 0], v: [0, 1, 0], W: L, H: 150, t: 10 }, { ad: "", o: [0, 0, 5], u: [1, 0, 0], v: [0, 0, 1], W: L, H: 200, t: 8 }]), { dikis, ic } = M.dikisler(P), A = new M.Analiz(P, dikis, ic, [{ aktif: true, z: 6, yan: "cift" }], { yontem: "mag", malzeme: "celik", kim: "robot" }), F = A.dk[0].h.F, Af = 1500, Aw = 1600, z0 = (Aw * 105) / (Af + Aw), I = (150 * 1000) / 12 + Af * z0 * z0 + (8 * 200 ** 3) / 12 + Aw * (105 - z0) ** 2, X = A.M.dugum, al = (x) => { let e2 = 1e9, j = 0; X.forEach((q, i) => { const m = Math.abs(q.a - x) + (q.p === 1 ? Math.abs(q.b - 200) : 1e6); if (m < e2) { e2 = m; j = i; } }); return A.serbest[6 * j + 2]; };
  ek("3 m T kiriş boyuna eğilmesi: program çözücüsü ile kiriş formülü", al(1500) - (al(0) + al(L)) / 2, M.kirisSehim(F, z0 - (F * 8) / 18 / F * 5, L, 207000, I), "mm", "iccs", "Karşılaştırma ölçümle değil, F·e·L²/(8EI) formülüyle"); ek("Aynı kirişin boydan kısalması", (({ lev }) => (lev[0].kis[0].d * Af + lev[1].kis[0].d * Aw) / (Af + Aw))(A.olcu(A.serbest)), (F * L) / 207000 / (Af + Aw), "mm", "iccs", "Formül: F·L/(E·A)");
  const bk = (Q, t, W, L2) => { const s = M.tendon(Q) / (W * t), k = 0.425 + (W / 2 / L2) ** 2; return s / ((k * Math.PI ** 2 * 207000) / 10.92 * (t / (W / 2)) ** 2); };
  const B = [["1219 × 1219 × 6,3 mm panel, 1,14 kJ/mm", bk(1140 * 0.8, 6.31, 1219, 1219), "dalgalandı, 12,9 mm", true, "aws"], ["Aynı panel, 1,64 kJ/mm", bk(1640 * 0.8, 6.31, 1219, 1219), "dalgalandı, 19,1 mm", true, "aws"], ["Aynı panel, 2,1 kJ/mm", bk(2100 * 0.8, 6.31, 1219, 1219), "dalgalandı, 21,4 mm", true, "aws"], ["300 × 200 × 2,5 mm sac, TIG 360 J/mm", bk(360, 2.5, 200, 300), "eyer gibi, yaklaşık 10 mm", true, "tig"]];
  return { S1, B };
}
const kay = (k) => `<a href="${KAYNAK[k][1]}" target="_blank" rel="noreferrer">${e(KAYNAK[k][0].split(":")[0])}</a>`;

/* ---------- sekmeler ---------- */
const SAYFA = {
  usta: () => { if (!R || hata) return `<div class="kart">${e(hata || "Önce Program bölümünde hesap yapın.")}</div>`; return `<div class="kart usta"><div class="sek3" style="float:right"><button class="ana" data-is="usta-yaz">Usta kartını yazdır</button></div>${htmlB(bloklar(sonResim, false))}</div>`; },
  dogru: () => `<div class="kart"><h2>Yap / yapma</h2><p class="not">Yeşil çerçeve doğru, kırmızı çerçeve yanlış.</p></div><div class="iki" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr))">${DOGRU.map(([b, d, y, m]) => `<div class="kart"><h2>${b}</h2><div class="dy"><div class="d">${d}<b style="color:#15803d">✓ Böyle yap</b></div><div class="y">${y}<b style="color:#b91c1c">✗ Böyle yapma</b></div></div><p style="margin-top:6px">${m}</p></div>`).join("")}</div>`,
  senaryo: () => `<div class="kart"><h2>Hazır örneklerle dene</h2><p>Bir örneği aç, sonucu gör, sonra ölçülerle oyna. Şimdiki ölçülerin yerine geçer.</p></div><div class="iki">${SENARYO.map((s, i) => `<div class="kart"><h2>${i + 1}. ${s.ad}</h2><p>${s.ne}</p><p><b>Neye bak:</b> ${s.bak}</p><button class="ana" data-sen="${i}">Bu örneği aç</button></div>`).join("")}</div>`,
  saglama: () => { const { S1, B } = saglama(); return `<div class="kart"><h2>Program doğru mu hesaplıyor?</h2><p>Yayımlanmış deney ve analizlerin girdileri programa verildi, sonuçlar yan yana kondu. Bu tablo her açılışta yeniden hesaplanır.</p><div class="kay"><table><tr><th>Örnek</th><th class="s">Program</th><th class="s">Yayımlanan</th><th class="s">Fark</th><th>Kaynak</th></tr>${S1.map((s) => `<tr><td>${e(s.ad)}${s.not ? `<div class="not">${e(s.not)}</div>` : ""}</td><td class="s">${nf(s.bizim, 2)} ${s.bir}</td><td class="s">${nf(s.ol, 2)} ${s.bir}</td><td class="s"><b>%${nf(((s.bizim - s.ol) / s.ol) * 100, 0)}</b></td><td>${kay(s.k)}</td></tr>`).join("")}</table></div></div><div class="kart"><h2>İnce sacda dalgalanma</h2><p>Oran 1'den büyükse program "dalgalanır" der.</p><div class="kay"><table><tr><th>Örnek</th><th class="s">Program oranı</th><th>Deneyde olan</th><th>Uyuyor mu</th><th>Kaynak</th></tr>${B.map((b) => `<tr><td>${b[0]}</td><td class="s">${nf(b[1], 1)}</td><td>${b[2]}</td><td>${b[1] > 1 === b[3] ? "✓" : "✗"}</td><td>${kay(b[4])}</td></tr>`).join("")}</table></div></div><div class="kart"><h2>Bilmeniz gereken sınırlar</h2><ul><li>Çekme tahmindir. Aynı koşulda yapılan ölçümler bile %10-30 oynar. Seri işten önce bir deneme parçası ölçün.</li><li>Paslanmaz ve alüminyum eğrileri tek bir deney serisinden alındı, ayrıca sınanmadı.</li><li>Mengenenin kazancı en çok %70 sayılır. Bu, soğuyunca sökülen parçada ölçülen değerdir.</li><li>Dikiş ölçüsünden ısı hesaplanırken (Otomatik) 1 mm³ dolgu için ortalama değerler kullanılır. Makine değerlerini elle girmek daha doğrudur.</li><li>Köşe kaynağında ısı çok yükselince ölçülen açı yeniden azalır. Program güvenli tarafta kalmak için bu azalmayı saymaz.</li><li>Tek taraflı dikişte dik levhanın yatması yaklaşık hesaplanır, yayımlanmış tek bir formülü yoktur.</li><li>Yuvarlak kenarlar küçük karelerle, borular 16 parçayla modellenir.</li><li>Dalgalanmada program riski söyler, kaç mm olacağını söylemez.</li></ul></div>`; },
  standart: () => `<div class="kart"><h2>Hangi standart ne işe yarıyor?</h2><div class="kay"><table><tr><th>Standart</th><th>Konusu</th><th>Bu programda</th></tr>${STANDART.map((s) => `<tr><td><b>${s[0]}</b></td><td>${s[1]}</td><td>${s[2]}${s[3] ? " " + kay(s[3]) : ""}</td></tr>`).join("")}</table></div></div><div class="iki"><div class="kart"><h2>ISO 13920: izin verilen eğrilik (mm)</h2><div class="kay"><table><tr><th>Parçanın uzun kenarı</th>${"EFGH".split("").map((s) => `<th class="s">${s}</th>`).join("")}</tr>${["30-120", "120-400", "400-1000", "1000-2000", "2000-4000", "4000-8000", "8000-12000"].map((a, i) => `<tr><td>${a}</td>${"EFGH".split("").map((s) => `<td class="s">${nf(M.DUZLUK[s][i])}</td>`).join("")}</tr>`).join("")}</table></div></div><div class="kart"><h2>Kullanılan formüller</h2><table><tr><th>Ne</th><th>Formül</th><th>Kaynak</th></tr><tr><td>Net ısı</td><td>Q = k·U·I·60/hız (J/mm)</td><td>EN 1011-1</td></tr><tr><td>Açı (bir paso)</td><td>θ = 0,155·Q/t² derece (Q/t² 9,3'e kadar; sonra eğri)</td><td>${kay("seong")}</td></tr><tr><td>Enine çekme, köşe</td><td>S = 0,00116·Q/t</td><td>${kay("iccs")}</td></tr><tr><td>Enine çekme, alın</td><td>S = 0,2·A/t + 0,05·boşluk</td><td>Blodgett, AWS el kitabı</td></tr><tr><td>Büzülme kuvveti</td><td>F = 0,2·Q (kN)</td><td>${kay("iccs")}</td></tr><tr><td>Tutulunca açı</td><td>φ = φ₀ / (1 + K/C), C = t⁴/(1+w/5)</td><td>${kay("nptel")}</td></tr><tr><td>Parçanın şekli</td><td>Levha sonlu elemanları, çekme iç gerinim olarak verilir</td><td>${kay("osaka")}</td></tr></table></div></div><div class="kart"><h2>Kaynaklar</h2><ul>${Object.values(KAYNAK).map((k) => `<li><a href="${k[1]}" target="_blank" rel="noreferrer">${e(k[0])}</a></li>`).join("")}</ul></div>`,
  yardim: () => `<div class="kart usta"><h2>Dört adımda kullan</h2><ol><li><b>Parça.</b> Şekli seç, ölçüleri yaz. Yazdığın ölçü resimde kırmızı çizgiyle görünür. SolidWorks'ten STEP dosyası da yükleyebilirsin.</li><li><b>Kaynak.</b> Usta mı robot mu, hangi yöntem, seç. Bilmediğini "Otomatik" bırak.</li><li><b>İzin verilen eğrilik.</b> Resimde yazan ISO 13920 sınıfını seç. Yazmıyorsa F bırak.</li><li><b>Sabitleme.</b> Program en iyi yerleri bulur. İstersen "Ben koyacağım" deyip parçaya tıklayarak kendin koy.</li></ol><h3>Sonucu nasıl okurum?</h3><p>Yeşil yazı: parça tamam. Kırmızı yazı: tutsan da fazla eğri kalır, "Ne yapmalı?" kutusuna bak. Renkli resimde mavi yerinde duran, kırmızı en çok oynayan yerdir. Şekil görülsün diye büyütülmüştür, gerçek ölçü yazıda.</p><h3>Neden çeker?</h3><p>Kaynak yeri ısınınca genleşmek ister, soğuk sac izin vermez, ezilir. Soğurken büzülür ve sacı kendine çeker. Isı üst yüzde olduğu için kenarlar o yöne kalkar. Dikişin yanından tutarsan sac dönemez.</p></div>`,
};
function sekme(k) {
  durdur(); sek = k; $("#sek").innerHTML = SEK.map(([a, b]) => `<button data-sek="${a}" aria-pressed="${a === k}">${b}</button>`).join(""); const an = $("#ana");
  if (k !== "program") { if (k === "usta" && R && !hata && sahne) sonResim = resimler(); an.innerHTML = SAYFA[k](); window.scrollTo(0, 0); return; }
  an.innerHTML = `<div class="duzen"><div id="sol"></div><div class="sag">${sagKabuk()}</div></div>`; if (sahne) { sahne.r.dispose(); sahne.r.forceContextLoss?.(); } sahne = new Sahne($("#sahne"), $("#etiket")); sahne.tik = tikla; solCiz(); calis();
}
function tikla(h) {
  if (S.men.mod !== "elle") return; const L = S.men.liste, G = (t) => M.nokta(R.P[t.pi], t.a, t.b), y = L.findIndex((t) => V.len(V.sub(G(t), G(h))) < Math.max(18, sahne.capi * 0.025)); if (y >= 0) L.splice(y, 1); else { let t = 0; if (dugme === "dayama") t = 1; L.push({ pi: h.pi, a: h.a, b: h.b, tek: t }); } gor = "takili"; calis();
}
const koy = (yol, v) => { const p = yol.split("."); let o = S; for (let i = 0; i < p.length - 1; i++) o = o[p[i]] ??= {}; o[p.at(-1)] = v; };
document.addEventListener("input", (ev) => {
  const t = ev.target; if (t.id === "zaman") { durdur(); if (R && !hata) { animHazir(); kare(+t.value / 1000); } return; } if (t.id === "abart") { abart = 2 ** +t.value; goster(); return; }
  const y = t.dataset?.y; if (!y || t.tagName === "SELECT" || t.type === "checkbox") return;
  if (t.type === "number") { const v = parseFloat(t.value), kt = !Number.isFinite(v) || (t.min !== "" && v < +t.min) || (t.max !== "" && v > +t.max); t.classList.toggle("kotu", kt); t.title = kt ? `${t.min} ile ${t.max} arasında olmalı` : ""; if (kt) return; koy(y, v); } else koy(y, t.value); if (y.startsWith("olc.")) { gor = "serbest"; } yenile(450);
});
document.addEventListener("change", (ev) => {
  const t = ev.target; if (t.id === "fDosya") { dosyaAl(t.files[0]); t.value = ""; return; } if (t.id === "fProje") { projeAc(t.files[0]); t.value = ""; return; }
  const y = t.dataset?.y; if (!y || (t.tagName !== "SELECT" && t.type !== "checkbox")) return; let v = t.type === "checkbox" ? t.checked : t.value; if (["ay.olculu", "ay.elle"].includes(y) || y.endsWith(".ters")) v = !!v; koy(y, v); if (y === "ay.kim") S.men.pay = v === "robot" ? Math.max(80, S.men.pay) : Math.min(60, S.men.pay); yenile(30);
});
document.addEventListener("focusin", (ev) => { const n = ev.target.closest?.(".al")?.dataset.no || null; if (n !== odak) { odak = n; if (sek === "program" && R && !hata && gor === "serbest" && !anim) goster(); } });
document.addEventListener("toggle", (ev) => { const k = ev.target.dataset?.k; if (k) acik[k] = ev.target.open; }, true);
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.sek) return sekme(d.sek); if (d.g) { durdur(); gor = d.g; $("#zaman").value = 0; return goster(); }
  if (d.sab) { S.sablon = d.sab; S.olc = {}; S.dosya = null; S.el = {}; S.men.liste = []; gor = "serbest"; if (sahne) sahne.kam = null; return calis(); }
  if (d.sen) { const v = varsay(), s = kop(SENARYO[d.sen].s); S = { ...v, ...s, men: v.men, ay: v.ay }; gor = "serbest"; return sekme("program"); }
  switch (d.is) {
    case "kay-el": S.dosyaMod = false; S.dosya = null; S.el = {}; S.men.liste = []; if (sahne) sahne.kam = null; return calis();
    case "kay-dosya": S.dosyaMod = true; return solCiz();
    case "dosya": return $("#fDosya").click();
    case "dik-oto": S.dikMod = "oto"; return calis();
    case "dik-elle": S.dikMod = "elle"; return calis();
    case "men-oto": S.men.mod = "oto"; gor = "takili"; return calis();
    case "men-elle": S.men.mod = "elle"; S.men.liste = R ? R.L.map(({ pi, a, b: y, tek }) => ({ pi, a, b: y, tek })) : []; gor = "takili"; return calis();
    case "men-bos": S.men.liste = []; return calis();
    case "ek-men": dugme = "ekle"; return solCiz();
    case "ek-day": dugme = "dayama"; return solCiz();
    case "kutu-ekle": S.kutu.push({ ad: "Parça " + (S.kutu.length + 1), x: 0, y: 0, z: S.kutu.length ? Math.max(...S.kutu.map((k) => k.z + k.dz)) : 0, dx: 200, dy: 100, dz: 10 }); return calis();
    case "kutu-sil": if (S.kutu.length > 1) S.kutu.splice(+d.i, 1); S.el = {}; return calis();
    case "oynat": return oynat();
    case "bak": return sahne.bak();
    case "kiyas": b.textContent = "Hesaplanıyor..."; setTimeout(() => { kiyasla(); b.textContent = "Seçenekleri karşılaştır"; }, 30); return;
    case "usta-yaz": return yazdir(bloklar(sonResim, false));
  }
  if (b.id === "bPdf") { const r = await hazirRapor(); if (r) yazdir(bloklar(r)); }
  if (b.id === "bWord") { const r = await hazirRapor(); if (r) indir(docx(bloklar(r)), dosyaAdi("docx")); }
  if (b.id === "bExcel") { const r = await hazirRapor(); if (r) indir(excel(r), dosyaAdi("xlsx")); }
  if (b.id === "bKaydet") indir(new Blob([JSON.stringify({ tur: "kaynak-cekme", surum: 1, S })], { type: "application/json" }), dosyaAdi("json"));
  if (b.id === "bAc") $("#fProje").click();
});
function yazdir(B) { const r = $("#rapor"); r.innerHTML = `<div class="usta">${htmlB(B)}</div>`; r.hidden = false; const t = document.documentElement.dataset.theme; delete document.documentElement.dataset.theme; Promise.all($$("img", r).map((i) => i.decode().catch(() => 0))).then(() => { window.print(); r.hidden = true; if (t) document.documentElement.dataset.theme = t; }); }
async function projeAc(f) { if (!f) return; try { const p = JSON.parse(await f.text()); if (p.tur !== "kaynak-cekme" || (!p.S?.dosya && !SABLON[p.S?.sablon])) throw 0; S = { ...varsay(), ...p.S, ay: { ...varsay().ay, ...p.S.ay }, men: { ...varsay().men, ...p.S.men } }; gor = "serbest"; sekme("program"); } catch { alert("Bu dosya bu programın proje dosyası değil."); } }
document.addEventListener("dragover", (ev) => { if (ev.target.closest?.("#yuk,#sahne")) ev.preventDefault(); });
document.addEventListener("drop", (ev) => { if (ev.target.closest?.("#yuk,#sahne")) { ev.preventDefault(); if (!S.dosyaMod) { S.dosyaMod = true; solCiz(); } acik[1] = true; dosyaAl(ev.dataTransfer.files[0]); } });
try { const t = localStorage.getItem("erp-tema"); if (t === "dark") document.documentElement.dataset.theme = "dark"; } catch { /* yok */ }
depo.oku(); if (S.dosyaMod) S.dosyaMod = false; sekme("program"); window.__KC = { get R() { return R; }, get S() { return S; }, saglama };
