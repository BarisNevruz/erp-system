"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  APP_STATUSES,
  DEFAULT_STATUS_MAP,
  ColumnMapping,
  ExistingOrder,
  ExistingUnit,
  ImalatOpts,
  StatusRule,
  buildImalat,
  normalize,
  planUpsert,
} from "@/lib/excel-import";
import { applyImalat, pickWork, etkinDegisiklikler } from "@/lib/excel-import-write";

type Props = {
  rows: unknown[][];
  headerIdx: number;
  mapping: ColumnMapping;
  missingRequired: boolean;
  onImported: () => void;
};

const FIELD_LABEL: Record<string, string> = {
  is_emri_no: "İş Emri No",
  proje_adi: "Proje",
  musteri: "Müşteri",
  urun_tipi: "Ürün tipi",
  adet: "Adet",
  siparis_tarihi: "Sipariş tarihi",
  termin_tarihi: "Termin",
  toplam_kg: "Toplam KG",
  siyah_sac_kg: "Siyah sac KG",
  hardox_kg: "Hardox KG",
  mc700_strenx_kg: "MC700/Strenx KG",
  aluminyum_kg: "Alüminyum KG",
  crni_kg: "CrNi KG",
  talasli_imalat_kg: "Talaşlı imalat KG",
  diger_kg: "Diğer KG",
  ms: "M/S",
  ulke: "Ülke",
  sac_kesim_talep_tarihi: "Sac kesim talep",
  tedarik_termin_tarihi: "Tedarik termin",
  proje_parca_kodu: "Proje parça kodu",
  plan_baslama_tarihi: "Plan. başlama",
  plan_bitis_tarihi: "Plan. bitiş",
  uretim_durumu: "Durum",
  uretim_yuzdesi: "Yüzde",
  baslama_tarihi: "Başlama",
  bitis_tarihi: "Bitiş",
};

const SQL_TEXT =
  "alter table customer_orders add column if not exists is_emri_no text;\n" +
  "alter table customer_orders add column if not exists toplam_kg numeric;\n" +
  "alter table customer_orders add column if not exists siyah_sac_kg numeric, add column if not exists hardox_kg numeric, add column if not exists mc700_strenx_kg numeric, add column if not exists aluminyum_kg numeric, add column if not exists crni_kg numeric, add column if not exists talasli_imalat_kg numeric;\n" +
  "alter table customer_orders add column if not exists diger_kg numeric, add column if not exists ulke text, add column if not exists ms text, add column if not exists sac_kesim_talep_tarihi date, add column if not exists tedarik_termin_tarihi date, add column if not exists proje_parca_kodu text, add column if not exists plan_baslama_tarihi date, add column if not exists plan_bitis_tarihi date, add column if not exists kg_notu text;";

async function fetchAll(table: string) {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    all.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return all;
}

function show(v: unknown) {
  return v === null || v === undefined || v === "" ? "boş" : String(v);
}

function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function ImalatPanel({ rows, headerIdx, mapping, missingRequired, onImported }: Props) {
  const [stripPrefix, setStripPrefix] = useState(true);
  const [includeHeld, setIncludeHeld] = useState(false);
  const [statusMap, setStatusMap] = useState<Record<string, StatusRule>>({ ...DEFAULT_STATUS_MAP });
  const [limit, setLimit] = useState(10);
  const [kgYaz, setKgYaz] = useState(true);
  const [cakismaUygula, setCakismaUygula] = useState(false);

  const [orders, setOrders] = useState<any[] | null>(null);
  const [units, setUnits] = useState<any[] | null>(null);
  const [columnsOk, setColumnsOk] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState("");

  const [asamaliIdler, setAsamaliIdler] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  async function loadExisting() {
    setLoadError("");
    setOrders(null);
    setUnits(null);
    try {
      const chk = await supabase.from("customer_orders").select("is_emri_no,toplam_kg,siyah_sac_kg,hardox_kg,mc700_strenx_kg,aluminyum_kg,crni_kg,talasli_imalat_kg,diger_kg,ulke,ms,plan_baslama_tarihi").limit(1);
      setColumnsOk(!chk.error);
      const [o, u] = await Promise.all([fetchAll("customer_orders"), fetchAll("production_tracking")]);
      // Aşama kaydı olan üretim kayıtları: durum ve yüzdeleri Excel ile değiştirilmez
      const ids = new Set<string>();
      for (let from = 0; ; from += 1000) {
        const r = await supabase.from("production_plan_tasks").select("production_id").range(from, from + 999);
        if (r.error) throw new Error("production_plan_tasks: " + r.error.message);
        (r.data || []).forEach((x: any) => x.production_id && ids.add(String(x.production_id)));
        if (!r.data || r.data.length < 1000) break;
      }
      setAsamaliIdler(ids);
      setOrders(o);
      setUnits(u);
    } catch (err: any) {
      setLoadError(err?.message || String(err));
    }
  }

  useEffect(() => {
    loadExisting();
  }, []);

  const opts: ImalatOpts = useMemo(() => ({ stripPrefix, includeHeld, statusMap, kgYaz }), [stripPrefix, includeHeld, statusMap, kgYaz]);

  const built = useMemo(() => buildImalat(rows, headerIdx, mapping, opts), [rows, headerIdx, mapping, opts]);

  const plan = useMemo(() => {
    if (!orders || !units) return null;
    return planUpsert(built, orders as ExistingOrder[], units as ExistingUnit[], opts, asamaliIdler);
  }, [built, orders, units, opts, asamaliIdler]);

  const work = useMemo(() => (plan ? pickWork(plan.orderOps, plan.unitOps, limit) : null), [plan, limit]);

  const held = built.reports.filter((r) => r.status === "hold");
  const blocked = built.reports.filter((r) => r.status === "block");

  const infoGroups = useMemo(() => {
    const g: Record<string, number[]> = {};
    built.reports.forEach((r) =>
      r.msgs
        .filter((m) => m.lvl === "info")
        .forEach((m) => {
          const k = m.text.replace(/\(.*?\)|"[^"]*"/g, "…");
          (g[k] = g[k] || []).push(r.excelRow);
        })
    );
    return g;
  }, [built]);

  const cnt = (ops: { op: string }[], k: string) => ops.filter((x) => x.op === k).length;
  const oOps = work?.orderOps || [];
  const uOps = work?.unitOps || [];
  const orderUpdEtkin = oOps.filter((x) => x.op === "update" && etkinDegisiklikler(x.changes, cakismaUygula).length > 0).length;
  const cakismalar = oOps.filter((x) => x.op === "update" && x.changes.some((c) => c.conflict));
  const toWrite = cnt(oOps, "new") + orderUpdEtkin + cnt(uOps, "new") + cnt(uOps, "update");

  const changeRows = useMemo(() => {
    const out: { kind: string; ref: string; text: string }[] = [];
    oOps
      .filter((x) => x.op === "update")
      .forEach((x) =>
        out.push({
          kind: "Sipariş",
          ref: `${x.rec.is_emri_no} · ${x.rec.siparis_no}`,
          text: x.changes.map((c) => `${c.conflict ? "⚠ ÇAKIŞMA " : ""}${FIELD_LABEL[c.field] || c.field}: ${show(c.from)} → ${show(c.to)}${c.conflict && !cakismaUygula ? " (yazılmayacak)" : ""}`).join("; "),
        })
      );
    uOps
      .filter((x) => x.op === "update")
      .forEach((x) =>
        out.push({
          kind: "Üretim",
          ref: x.rec.uretim_no,
          text: x.changes.map((c) => `${c.conflict ? "⚠ ÇAKIŞMA " : ""}${FIELD_LABEL[c.field] || c.field}: ${show(c.from)} → ${show(c.to)}${c.conflict && !cakismaUygula ? " (yazılmayacak)" : ""}`).join("; "),
        })
      );
    return out;
  }, [oOps, uOps]);

  function setStatus(excelValue: string, durum: string) {
    const key = normalize(excelValue);
    const next = { ...statusMap };
    if (!durum) delete next[key];
    else
      next[key] = {
        durum,
        yuzde: durum === "Tamamlandı" || durum === "Sevk Edildi" ? 100 : durum === "Beklemede" ? 0 : null,
      };
    setStatusMap(next);
    setResult(null);
  }

  async function write() {
    if (!plan || !work || !orders || !units || toWrite === 0) return;
    const ok = window.confirm(
      `${cnt(oOps, "new")} yeni sipariş, ${cnt(oOps, "update")} sipariş güncellemesi, ${cnt(uOps, "new")} yeni üretim kaydı ve ${cnt(
        uOps,
        "update"
      )} üretim güncellemesi yazılacak.\n\nÖnce sistemdeki mevcut kayıtların yedeği bilgisayarınıza indirilecek.\nDevam edilsin mi?`
    );
    if (!ok) return;

    setBusy(true);
    setResult(null);
    try {
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(
        d.getHours()
      ).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
      setStep("Yedek indiriliyor");
      downloadJson(`yedek-siparis-uretim-${stamp}.json`, {
        olusturma: d.toISOString(),
        not: "Excel aktarımından hemen önceki hâl. customer_orders ve production_tracking tablolarının tamamı.",
        customer_orders: orders,
        production_tracking: units,
      });
      await new Promise((r) => setTimeout(r, 600));

      const rep = await applyImalat(supabase as any, work.orderOps, work.unitOps, setStep, cakismaUygula);
      setResult({ ok: rep.ok, lines: rep.lines });
      if (rep.ok) onImported();
      await loadExisting();
    } catch (err: any) {
      setResult({ ok: false, lines: ["İşlem hatası: " + (err?.message || err)] });
    }
    setStep("");
    setBusy(false);
  }

  const tile = (title: string, big: string, sub: string, tone: "" | "warn" | "bad" = "") => (
    <div
      className={`rounded-xl border p-4 ${
        tone === "bad" ? "bg-red-50 border-red-200" : tone === "warn" ? "bg-yellow-50 border-yellow-200" : "bg-slate-50 border-slate-200"
      }`}
    >
      <p className="text-sm text-slate-600">{title}</p>
      <p className="text-2xl font-bold">{big}</p>
      <p className="text-xs text-slate-600 mt-1">{sub}</p>
    </div>
  );

  return (
    <div className="mt-8">
      {columnsOk === false && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-4 text-sm mb-4">
          <p className="font-bold">Veritabanında yeni sütunlar yok, yazma kapalı.</p>
          <p className="mt-1">Supabase panelinde SQL Editor'ü açıp aşağıdaki iki satırı bir kez çalıştırın, sonra sayfayı yenileyin:</p>
          <pre className="mt-2 bg-white border border-red-200 rounded-lg p-3 text-xs whitespace-pre-wrap">{SQL_TEXT}</pre>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-4 text-sm mb-4">
          Sistemdeki kayıtlar okunamadı: {loadError}
          <button onClick={loadExisting} className="ml-3 underline">
            Tekrar dene
          </button>
        </div>
      )}

      <h2 className="text-lg font-bold">Önizleme: ne olacak?</h2>
      <p className="text-sm text-slate-600">
        Henüz hiçbir şey kaydedilmedi. Aşağıdaki sayılar, Excel'in sistemdeki mevcut kayıtlarla karşılaştırılmış hâlidir.
        {!plan && !loadError && " Sistemdeki kayıtlar okunuyor…"}
      </p>

      {plan && work && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            {tile("Siparişler", `${cnt(oOps, "new")} yeni`, `${cnt(oOps, "update")} güncellenecek · ${cnt(oOps, "same")} değişmeyen`)}
            {tile("Üretim kayıtları", `${cnt(uOps, "new")} yeni`, `${cnt(uOps, "update")} güncellenecek · ${cnt(uOps, "same")} değişmeyen`)}
            {tile("Bekletilen satır", String(held.length), "uyarılı, onayınızı bekliyor", held.length ? "warn" : "")}
            {tile("Hatalı satır", String(blocked.length), "aktarılmaz", blocked.length ? "bad" : "")}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            <div>
              <h3 className="font-bold mb-2">Seçenekler</h3>
              <label className="flex gap-2 items-start text-sm">
                <input type="checkbox" checked={stripPrefix} onChange={(e) => { setStripPrefix(e.target.checked); setResult(null); }} className="mt-1" />
                <span>
                  İmalat No'daki harf önekini kaldır (STAR26490 → 26490)
                  <br />
                  <span className="text-xs text-slate-500">
                    Uygulamanın kendi ürettiği üretim numarası biçimi bu. Sistemdeki eski kayıtlar öneksiz ise açık kalsın, aksi hâlde kopya açılır.
                  </span>
                </span>
              </label>
              <label className="flex gap-2 items-start text-sm mt-3">
                <input type="checkbox" checked={includeHeld} onChange={(e) => { setIncludeHeld(e.target.checked); setResult(null); }} className="mt-1" />
                <span>
                  Bekletilen uyarılı satırları da aktar
                  <br />
                  <span className="text-xs text-slate-500">Varsayılan kapalı: şüpheli satırlar siz onaylamadan yazılmaz.</span>
                </span>
              </label>
              <label className="flex gap-2 items-start text-sm mt-3">
                <input type="checkbox" checked={kgYaz} onChange={(e) => { setKgYaz(e.target.checked); setResult(null); }} className="mt-1" />
                <span>
                  Bu sayfadaki Toplam KG yazılsın
                  <br />
                  <span className="text-xs text-slate-500">
                    Dosyada "Ağırlık Detay" sayfası varsa kapatın: ağırlıkları doğrulanmış mail değerleriyle o sayfa yazar. ERP'den gelen Toplam KG bazı işlerde 2-48 kat şişmiş olabilir.
                  </span>
                </span>
              </label>
              <label className="flex gap-2 items-start text-sm mt-3">
                <input type="checkbox" checked={cakismaUygula} onChange={(e) => { setCakismaUygula(e.target.checked); setResult(null); }} className="mt-1" />
                <span>
                  Çakışan ağırlık/malzeme değerleri Excel'dekiyle değiştirilsin ({cakismalar.length} sipariş)
                  <br />
                  <span className="text-xs text-slate-500">
                    Kapalıyken sistemde dolu bir ağırlık Excel'dekinden farklıysa kayıt DEĞİŞTİRİLMEZ, önizlemede "⚠ ÇAKIŞMA" olarak listelenir. Boş olan alanlar her zaman doldurulur.
                  </span>
                </span>
              </label>
              <div className="mt-4">
                <label className="block text-sm font-semibold mb-1">İlk kaç sipariş yazılsın? (0 = hepsi)</label>
                <input
                  type="number"
                  min={0}
                  value={limit}
                  onChange={(e) => { setLimit(Math.max(0, Number(e.target.value) || 0)); setResult(null); }}
                  className="w-32 bg-white border border-slate-300 rounded-xl px-3 py-2"
                />
                <p className="text-xs text-slate-500 mt-1">
                  İlk denemede küçük bir sayıyla başlayın, sonucu Müşteri Siparişleri ve Üretim Takip sayfalarında kontrol edin, sonra 0 yapıp kalanını aktarın.
                  {limit > 0 && work.totalWithWork > work.selectedWithWork && (
                    <> Bu sefer {work.selectedWithWork} sipariş yazılacak, {work.totalWithWork - work.selectedWithWork} sipariş sonraya kalacak.</>
                  )}
                </p>
              </div>
            </div>

            <div>
              <h3 className="font-bold mb-2">Durum eşleştirme</h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-left">Excel'deki durum</th>
                      <th className="px-3 py-2 text-left">Sistemdeki durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {built.excelStatuses.map((st) => {
                      const r = statusMap[normalize(st)];
                      return (
                        <tr key={st} className="border-t border-slate-100">
                          <td className="px-3 py-2">{st}</td>
                          <td className="px-3 py-2">
                            <select
                              value={r ? r.durum : ""}
                              onChange={(e) => setStatus(st, e.target.value)}
                              className={`w-full bg-white border rounded-lg px-2 py-1 ${r ? "border-slate-300" : "border-red-400"}`}
                            >
                              <option value="">— seçiniz —</option>
                              {APP_STATUSES.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {held.length > 0 && (
            <details open className="mt-5 text-sm">
              <summary className="cursor-pointer font-semibold text-yellow-800">Bekletilen satırlar ({held.length})</summary>
              <ul className="mt-2 space-y-1">
                {held.map((r) => (
                  <li key={r.excelRow}>
                    Satır {r.excelRow} · {r.isEmri}: {r.msgs.filter((m) => m.lvl !== "info").map((m) => m.text).join("; ")}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {blocked.length > 0 && (
            <details open className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-red-700">Hatalı satırlar ({blocked.length})</summary>
              <ul className="mt-2 space-y-1 max-h-64 overflow-auto">
                {blocked.map((r) => (
                  <li key={r.excelRow}>
                    Satır {r.excelRow} · {r.isEmri}: {r.msgs.filter((m) => m.lvl !== "info").map((m) => m.text).join("; ")}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {Object.keys(infoGroups).length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-700">Bilgi notları (aktarımı engellemez)</summary>
              <ul className="mt-2 space-y-1">
                {Object.entries(infoGroups).map(([k, v]) => (
                  <li key={k}>
                    {k}: <b>{v.length}</b> satır ({v.slice(0, 6).join(", ")}
                    {v.length > 6 ? "…" : ""})
                  </li>
                ))}
              </ul>
            </details>
          )}

          <details className="mt-3 text-sm" open={changeRows.length > 0 && changeRows.length <= 12}>
            <summary className="cursor-pointer font-semibold text-slate-800">
              Üzerine yazılacak mevcut kayıtlar ({changeRows.length})
            </summary>
            {changeRows.length > 0 ? (
              <div className="overflow-x-auto mt-2 border border-slate-200 rounded-xl">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-left">Tür</th>
                      <th className="px-3 py-2 text-left">Kayıt</th>
                      <th className="px-3 py-2 text-left">Değişiklik (eski → yeni)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changeRows.slice(0, 60).map((c, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-2">{c.kind}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{c.ref}</td>
                        <td className="px-3 py-2">{c.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-slate-500">Üzerine yazılacak mevcut kayıt yok.</p>
            )}
            {changeRows.length > 60 && <p className="text-xs text-slate-500 mt-1">İlk 60 değişiklik gösteriliyor.</p>}
          </details>

          <p className="text-xs text-slate-500 mt-4">
            Kurallar: Excel'de dolu olan değer sistemdekinin üzerine yazar. Excel'de boş olan hücre sistemdeki değeri silmez. Sorumlu, not ve son aşama
            alanlarına dokunulmaz. Sistemde "Sevk Edildi" olan kayıt, Excel "Tamamlandı" dese de geri alınmaz. Yazmadan önce sistemdeki kayıtların yedeği
            otomatik indirilir.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={write}
              disabled={busy || toWrite === 0 || columnsOk === false || missingRequired}
              className="bg-slate-900 text-white font-semibold rounded-xl px-6 py-3 disabled:opacity-40"
            >
              {busy
                ? step || "Yazılıyor…"
                : toWrite
                ? `${toWrite} kaydı yaz (mevcutların üzerine yaz)`
                : "Yazılacak değişiklik yok, her şey güncel"}
            </button>
            <button onClick={loadExisting} disabled={busy} className="text-sm underline text-slate-600 disabled:opacity-40">
              Sistemdeki kayıtları yeniden oku
            </button>
          </div>
        </>
      )}

      {result && (
        <div
          className={`mt-4 rounded-xl border p-4 text-sm ${
            result.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          {result.lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
          {result.ok && (
            <p className="mt-2">
              Kontrol edin: <a className="underline" href="/customer-orders">Müşteri Siparişleri</a> ·{" "}
              <a className="underline" href="/production-tracking">Üretim Takip</a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
