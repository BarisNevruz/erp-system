// Deneme sürümü: Supabase yerine tarayıcı içindeki kopya. Canlı veritabanına hiçbir istek gitmez.
import { musteriBirlestir, urunBirlestir } from "../../lib/ad-birlestir";
const ANAHTAR = "erp-deneme-db-v1";
const kopya = (x: any) => JSON.parse(JSON.stringify(x));
let db: Record<string, any[]>;
try { db = JSON.parse(localStorage.getItem(ANAHTAR) || "null") || kopya((window as any).__TOHUM); } catch { db = kopya((window as any).__TOHUM); }
for (const t of ["firma_ziyaretleri", "firma_ziyaret_dosyalari", "toplanti_kayitlari"]) db[t] ||= [];
// Veritabanındaki mesai_hesapla işlevinin karşılığı: her değişiklikten sonra bütün günler yeniden hesaplanır.
function mesaiHesapla() {
  const kay = new Map([...db.daily_activities, ...db.production_area_entries].map((x) => [x.id, x])), birikim = new Map<string, number>();
  const zaman = (a: any) => { const k = kay.get(a.faaliyet_id || a.alan_kaydi_id); return `${k?.created_at || a.created_at || ""}|${String(k?.item_no || 0).padStart(5, "0")}|${a.id}`; };
  [...db.production_assignments].sort((a, b) => (zaman(a) < zaman(b) ? -1 : 1)).forEach((a) => {
    const g = String(a.work_date).slice(0, 10), t = db.resmi_tatiller.find((x) => x.tarih === g), hs = [0, 6].includes(new Date(g + "T12:00:00Z").getUTCDay());
    const sinir = (hs || (t && !t.yarim_gun) ? 0 : t ? 4.5 : 9) * (a.worker_id ? 1 : a.kisi_sayisi || 1), saat = Number(a.actual_hours || 0), k = g + (a.worker_id || a.id), top = (birikim.get(k) || 0) + saat;
    birikim.set(k, top); a.fazla_mesai = Math.max(0, Math.min(saat, top - sinir));
  });
}
// Veritabanındaki calisma_saati_esle tetikleyicisinin karşılığı
function saatEsle(t: string, r: any) {
  const fk = t === "daily_activities" ? "faaliyet_id" : t === "production_area_entries" ? "alan_kaydi_id" : ""; if (!fk) return;
  db.production_assignments = db.production_assignments.filter((x) => x[fk] !== r.id);
  const ortak = { production_id: r.production_id ?? null, stage_name: r.stage_name ?? null, is_kolu: r.is_kolu ?? null, work_date: r.activity_date || r.entry_date, planned_hours: 0, [fk]: r.id };
  if (r.kisi_saati && !(r.worker_names || []).length && r.kisi_sayisi) db.production_assignments.push({ id: yeniId("production_assignments"), created_at: new Date().toISOString(), worker_id: null, ...ortak, actual_hours: r.kisi_saati * r.kisi_sayisi, kisi_sayisi: r.kisi_sayisi });
  if (r.kisi_saati) for (const ad of new Set<string>(r.worker_names || [])) db.production_assignments.push({ id: yeniId("production_assignments"), created_at: new Date().toISOString(), ...ortak, worker_id: db.production_workers.find((w) => (w.full_name || w.name) === ad)?.id ?? null, actual_hours: r.kisi_saati });
}
if (!db.mail_kayitlari) db.mail_kayitlari = [];
if (!db.is_kollari) db.is_kollari = ["Kaynakçı","Boyacı","Montajcı","Konfor Montajcı","Elektrikçi","Frenci","Robot Kaynak Operatörü","Abkant Operatörü","Kumlamacı","Kaliteci","Depocu","Üretim Mühendisi","Fabrika Müdürü","Üretim Müdürü","Proje Mühendisi","İK","Satınalma","Ustabaşı","Tornacı","Testereci","Dış Hizmet Alım"].map((name, i) => ({ id: "is-" + i, name, active: true }));
const kaydet = () => { mesaiHesapla(); try { localStorage.setItem(ANAHTAR, JSON.stringify(db)); } catch (e) { console.warn("Deneme verisi saklanamadı", e); } };
export const sifirla = () => { try { localStorage.removeItem(ANAHTAR); } catch {} location.reload(); };
mesaiHesapla();
const SAYISAL = new Set(["mail_groups", "profiles", "whatsapp_contacts", "whatsapp_groups", "degisiklik_gecmisi"]);
const yeniId = (t: string) => SAYISAL.has(t) ? Math.max(0, ...db[t].map((x) => Number(x.id) || 0)) + 1 : (crypto.randomUUID ? crypto.randomUUID() : "x" + Date.now() + Math.random());
const ILISKI: Record<string, Record<string, string>> = { production_tracking: { customer_orders: "customer_order_id" }, production_assignments: { production_tracking: "production_id", production_workers: "worker_id" }, production_plan_tasks: { production_tracking: "production_id" } };
const VARSAYILAN: Record<string, any> = { customer_list: { active: true }, product_types: { active: true }, tedarikciler: { active: true }, is_kollari: { active: true }, project_orders: { satin_alma_yapildi: false }, customer_orders: { durum: "Aktif", adet: 1 }, production_workers: { active: true, beyaz_yaka: false, mavi_yaka: false }, mail_contacts: { active: true } };
const TEKIL: Record<string, string> = { production_tracking: "uretim_no", resmi_tatiller: "tarih", tedarikciler: "name", is_kollari: "name", profiles: "email" };
const ZORUNLU: Record<string, string[]> = { project_orders: ["proje_siparis_tarihi", "termin_tarihi", "proje_adi", "urun_tipi", "musteri_adi"] };
function tetik(t: string, r: any) {
  if (t === "customer_orders") { r.musteri = musteriBirlestir(r.musteri); r.urun_tipi = urunBirlestir(r.urun_tipi); }
  if (t === "project_orders") {
    r.musteri_adi = musteriBirlestir(r.musteri_adi); r.urun_tipi = urunBirlestir(r.urun_tipi);
    r.toplam_malzeme_kg = ["siyah_sac_kg", "hardox_kg", "mc700_strenx_kg", "aluminyum_kg", "crni_kg", "talasli_imalat_kg"].reduce((a, k) => a + Number(r[k] || 0), 0);
  }
  if (t === "customer_list") r.name = musteriBirlestir(r.name);
  if (t === "product_types") r.name = urunBirlestir(r.name);
  if (t === "production_tracking" && r.uretim_durumu === "Tamamlandı") r.son_asama = "Sevk";
}
function denetle(t: string, r: any): string | null {
  for (const k of ZORUNLU[t] || []) if (r[k] === null || r[k] === undefined || r[k] === "") return `${k} boş olamaz`;
  const k = TEKIL[t];
  if (k && r[k] !== null && r[k] !== undefined && db[t].some((x) => x.id !== r.id && x[k] === r[k])) return `Bu kayıt zaten var (${k}: ${r[k]})`;
  return null;
}
function gecmis(t: string, islem: string, eski: any, yeni: any) {
  if (t !== "customer_orders" && t !== "production_tracking") return;
  const r = yeni || eski;
  const deg: any = {};
  if (eski && yeni) { for (const k of Object.keys(yeni)) if (JSON.stringify(eski[k]) !== JSON.stringify(yeni[k])) deg[k] = { eski: eski[k] ?? null, yeni: yeni[k] }; if (!Object.keys(deg).length) return; }
  db.degisiklik_gecmisi.push({ id: yeniId("degisiklik_gecmisi"), zaman: new Date().toISOString(), tablo: t, kayit_id: r.id, islem, kullanici: "deneme", ozet: `${r.siparis_no || r.uretim_no || ""} ${r.proje_adi || ""}`.trim(), degisenler: eski && yeni ? deg : yeni, eski: yeni ? null : eski });
}
function sil(t: string, ids: Set<any>) {
  db[t].filter((r) => ids.has(r.id)).forEach((r) => gecmis(t, "silme", r, null));
  db[t] = db[t].filter((r) => !ids.has(r.id));
  const alt = (c: string, k: string) => sil(c, new Set(db[c].filter((r) => ids.has(r[k])).map((r) => r.id)));
  const bos = (c: string, k: string) => db[c].forEach((r) => { if (ids.has(r[k])) r[k] = null; });
  if (t === "customer_orders") { alt("production_tracking", "customer_order_id"); ["project_orders", "sac_siparisleri", "ek_kesimler"].forEach((c) => bos(c, "customer_order_id")); }
  if (t === "production_tracking") { alt("production_plan_tasks", "production_id"); alt("production_assignments", "production_id"); }
  if (t === "daily_activities") alt("production_assignments", "faaliyet_id");
  if (t === "production_area_entries") alt("production_assignments", "alan_kaydi_id");
  if (t === "production_workers") bos("production_assignments", "worker_id");
}
function calis(t: string, adimlar: [string, any[]][]) {
  if (!db[t]) return { data: null, error: { message: `Tablo yok: ${t}` }, count: null, status: 404 };
  const [eylem, arg] = adimlar[0];
  const kos: ((r: any) => boolean)[] = [], sira: [string, any][] = [];
  let bas = 0, son = 999, tek = 0, dondur = eylem === "select";
  const test = (op: string, k: string, v: any) => (r: any) => { const a = r[k] ?? null; switch (op) {
    case "eq": return a !== null && String(a) === String(v); case "neq": return a !== null && String(a) !== String(v);
    case "is": return a === v; case "in": return v.map(String).includes(String(a));
    case "gt": return a > v; case "gte": return a >= v; case "lt": return a !== null && a < v; case "lte": return a !== null && a <= v;
    case "ilike": case "like": return new RegExp("^" + String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i").test(String(a ?? "")); }
    throw new Error("Denemede desteklenmeyen süzme: " + op); };
  for (const [ad, a] of adimlar.slice(1)) {
    if (ad === "select") dondur = true; else if (ad === "order") sira.push([a[0], a[1] || {}]);
    else if (ad === "limit") son = bas + a[0] - 1; else if (ad === "range") [bas, son] = a;
    else if (ad === "single") tek = 1; else if (ad === "maybeSingle") tek = 2;
    else if (ad === "not") { const f = test(a[1], a[0], a[2]); kos.push((r) => !f(r)); } else kos.push(test(ad, a[0], a[1]));
  }
  const uyan = () => db[t].filter((r) => kos.every((f) => f(r)));
  let out: any[] = [];
  if (eylem === "insert" || eylem === "upsert") {
    for (const v of ([] as any[]).concat(arg[0])) {
      const r = { created_at: new Date().toISOString(), ...(VARSAYILAN[t] || {}), ...v, id: v.id ?? yeniId(t) };
      tetik(t, r); const h = denetle(t, r); if (h) return { data: null, error: { message: h }, count: null, status: 409 };
      out.push(r);
    }
    out.forEach((r) => { db[t].push(r); gecmis(t, "ekleme", null, r); saatEsle(t, r); }); kaydet();
  } else if (eylem === "update") {
    out = uyan();
    for (const r of out) { const y = { ...r, ...arg[0] }; tetik(t, y); const h = denetle(t, y); if (h) return { data: null, error: { message: h }, count: null, status: 409 }; gecmis(t, "güncelleme", r, y); if (t === "is_kollari" && y.name !== r.name) for (const c of ["daily_activities", "production_area_entries", "production_assignments"]) db[c].forEach((x) => { if (x.is_kolu === r.name) x.is_kolu = y.name; }); Object.assign(r, y); saatEsle(t, r); }
    kaydet();
  } else if (eylem === "delete") { out = uyan(); if (t === "is_kollari" && out.some((k) => ["daily_activities", "production_area_entries", "production_assignments"].some((c) => db[c].some((x) => x.is_kolu === k.name)))) return { data: null, error: { message: "violates foreign key constraint" }, count: null, status: 409 }; sil(t, new Set(out.map((r) => r.id))); kaydet(); }
  else out = uyan();
  const count = out.length;
  if (!dondur) return { data: null, error: null, count: null, status: 200 };
  out = [...out];
  if (sira.length) out.sort((x, y) => { for (const [k, o] of sira) { const a = x[k] ?? null, b = y[k] ?? null; if (a === b) continue; const inis = o.ascending === false; const nf = o.nullsFirst ?? inis; if (a === null) return nf ? -1 : 1; if (b === null) return nf ? 1 : -1; const c = typeof a === "string" && typeof b === "string" ? (/^\d{4}-/.test(a) ? (a < b ? -1 : 1) : a.localeCompare(b, "tr")) : a < b ? -1 : 1; if (c) return inis ? -c : c; } return 0; });
  out = kopya(out.slice(bas, son + 1));
  const sut = String((eylem === "select" ? arg[0] : "") || "");
  for (const [tab, fk] of Object.entries(ILISKI[t] || {})) if (new RegExp(tab + "\\s*\\(").test(sut)) out.forEach((r) => { r[tab] = kopya(db[tab].find((x) => x.id === r[fk]) || null); });
  if (tek) { if (!out.length && tek === 1) return { data: null, error: { message: "Kayıt bulunamadı" }, count: 0, status: 406 }; return { data: out[0] ?? null, error: null, count, status: 200 }; }
  return { data: out, error: null, count, status: 200 };
}
function sorgu(t: string): any {
  const adimlar: [string, any[]][] = []; let p: Promise<any> | null = null;
  const git = () => (p ||= Promise.resolve().then(() => { try { return calis(t, adimlar); } catch (e: any) { console.error(e); return { data: null, error: { message: String(e.message || e) }, count: null, status: 500 }; } }));
  const px: any = new Proxy(function () {}, { get(_h, o) { if (typeof o === "symbol") return undefined; if (o === "then") return (a: any, b: any) => git().then(a, b); if (o === "catch") return (b: any) => git().catch(b); if (o === "finally") return (f: any) => git().finally(f); return (...a: any[]) => { adimlar.push([o, a]); return px; }; } });
  return px;
}
export const supabase: any = { from: sorgu, auth: { getSession: async () => ({ data: { session: null }, error: null }), signOut: async () => ({ error: null }) } };
