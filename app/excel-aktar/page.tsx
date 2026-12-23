"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import Sidebar from "@/components/Sidebar";
import ImalatPanel from "./ImalatPanel";
import AgirlikPanel from "./AgirlikPanel";
import { supabase } from "@/lib/supabase";
import {
  TARGETS,
  ColumnMapping,
  autoMap,
  buildRecords,
  dedupeKey,
  detectTarget,
  findHeaderRow,
  imalatNumaralari,
  normalize,
} from "@/lib/excel-import";

type Sheets = Record<string, unknown[][]>;

const SELECT_COLUMNS: Record<string, string> = {
  customer_orders: "siparis_no",
  project_orders: "proje_adi,urun_tipi,proje_siparis_tarihi",
  daily_activities: "activity_date,item_no,activity_text",
  sac_siparisleri: "*",
  ek_kesimler: "*",
};

function colLetter(i: number) {
  let s = "";
  let n = i;
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

/* Eşleştirmeyi sütun numarası yerine başlık adıyla saklar; sonraki dosyada sütun sırası değişse de çalışır */
function mapKey(targetKey: string) {
  return "erp-excel-map:" + targetKey;
}

function loadSavedMapping(targetKey: string, headers: string[]): ColumnMapping | null {
  try {
    const raw = localStorage.getItem(mapKey(targetKey));
    if (!raw) return null;
    const saved: Record<string, string | null> = JSON.parse(raw);
    const norm = headers.map(normalize);
    const mapping: ColumnMapping = {};
    let hits = 0;
    for (const [field, h] of Object.entries(saved)) {
      if (!h) {
        mapping[field] = null;
        continue;
      }
      const idx = norm.indexOf(h);
      mapping[field] = idx >= 0 ? idx : null;
      if (idx >= 0) hits++;
    }
    return hits > 0 ? mapping : null;
  } catch {
    return null;
  }
}

function saveMapping(targetKey: string, mapping: ColumnMapping, headers: string[]) {
  try {
    const out: Record<string, string | null> = {};
    for (const [field, col] of Object.entries(mapping)) {
      out[field] = col === null || col === undefined ? null : normalize(headers[col]);
    }
    localStorage.setItem(mapKey(targetKey), JSON.stringify(out));
  } catch {
    /* tarayıcı depolamayı engelliyorsa sessizce geç */
  }
}

async function fetchAll(table: string, columns: string) {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return all;
}

export default function ExcelAktarPage() {
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState<Sheets>({});
  const [sheetName, setSheetName] = useState("");
  const [rows, setRows] = useState<unknown[][]>([]);
  const [headerIdx, setHeaderIdx] = useState(0);
  const [targetKey, setTargetKey] = useState(TARGETS[0].key);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const target = TARGETS.find((t) => t.key === targetKey) || TARGETS[0];
  const isImalat = target.special === "imalat";
  const isAgirlik = target.special === "agirlik";

  const headers = useMemo(
    () => (rows[headerIdx] || []).map((c) => String(c ?? "").trim()),
    [rows, headerIdx]
  );

  const records = useMemo(
    () => buildRecords(target, rows, headerIdx, mapping),
    [target, rows, headerIdx, mapping]
  );

  const valid = records.filter((r) => r.problems.length === 0);
  const invalid = records.filter((r) => r.problems.length > 0);
  const missingRequired = target.fields.filter((f) => f.required && mapping[f.key] == null);

  function prepare(nextRows: unknown[][], hIdx: number, forcedTarget?: string) {
    const hs = (nextRows[hIdx] || []).map((c) => String(c ?? "").trim());
    const ranking = detectTarget(hs);
    const tKey = forcedTarget || ranking[0].target.key;
    const t = TARGETS.find((x) => x.key === tKey) || TARGETS[0];

    const saved = loadSavedMapping(t.key, hs);
    const m = saved || autoMap(hs, t).mapping;

    setTargetKey(t.key);
    setMapping(m);
    setNote(
      saved
        ? "Daha önce kaydettiğiniz sütun eşleştirmesi uygulandı."
        : forcedTarget
        ? ""
        : `Dosya "${t.label}" olarak tahmin edildi. Yanlışsa aşağıdan değiştirin.`
    );
  }

  function pickSheet(name: string, all: Sheets) {
    const r = all[name] || [];
    const h = findHeaderRow(r);
    setSheetName(name);
    setRows(r);
    setHeaderIdx(h);
    prepare(r, h);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setResult(null);
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const all: Sheets = {};
      for (const name of wb.SheetNames) {
        all[name] = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], {
          header: 1,
          raw: true,
          defval: "",
        });
      }
      const filled = wb.SheetNames.filter((n) => all[n].length > 0);
      if (filled.length === 0) {
        alert("Dosyada okunabilir veri bulunamadı.");
        return;
      }
      setSheets(all);
      // Özet/rapor sayfaları yerine veri tablosuna en çok benzeyen sayfayı seç
      let best = filled[0];
      let bestScore = -Infinity;
      for (const n of filled) {
        const hs = (all[n][findHeaderRow(all[n])] || []).map((c) => String(c ?? "").trim());
        const sc = detectTarget(hs)[0].score + Math.min(all[n].length, 50);
        if (sc > bestScore) {
          bestScore = sc;
          best = n;
        }
      }
      pickSheet(best, all);
    } catch (err: any) {
      alert("Dosya okunamadı: " + (err?.message || err));
    }
  }

  function changeHeaderRow(n: number) {
    const idx = Math.max(0, Math.min(rows.length - 1, n - 1));
    setHeaderIdx(idx);
    prepare(rows, idx, targetKey);
  }

  function changeTarget(key: string) {
    setResult(null);
    prepare(rows, headerIdx, key);
  }

  function changeMapping(field: string, value: string) {
    setMapping({ ...mapping, [field]: value === "" ? null : Number(value) });
  }

  async function runImport() {
    if (valid.length === 0) return;
    setBusy(true);
    setResult(null);

    try {
      const existing = await fetchAll(target.table, SELECT_COLUMNS[target.key]);
      const seen = new Set(existing.map((e) => dedupeKey(target, e)));
      const byKey = new Map<string, any>();
      if (target.updateExisting) existing.forEach((e) => byKey.set(dedupeKey(target, e), e));

      // Mail kayıtlarını iş emrine bağlamak için: imalat numarası -> sipariş
      const siparisBagi = new Map<string, { id: string; isEmri: string }>();
      if (target.table === "sac_siparisleri") {
        const [u, o] = await Promise.all([
          fetchAll("production_tracking", "uretim_no,customer_order_id"),
          fetchAll("customer_orders", "id,is_emri_no"),
        ]);
        const isEmriOf = new Map<string, string>(o.map((x: any) => [String(x.id), String(x.is_emri_no ?? "")]));
        u.forEach((x: any) => {
          const no = String(x.uretim_no ?? "").replace(/\D/g, "");
          if (no && x.customer_order_id && !siparisBagi.has(no)) siparisBagi.set(no, { id: String(x.customer_order_id), isEmri: isEmriOf.get(String(x.customer_order_id)) || "" });
        });
      }
      const bagla = (rec: Record<string, unknown>) => {
        if (target.table !== "sac_siparisleri") return;
        const hit = imalatNumaralari(rec.imalat_no).map((n) => siparisBagi.get(n)).find(Boolean);
        if (hit) {
          rec.customer_order_id = hit.id;
          rec.is_emri_no = hit.isEmri || null;
        }
      };
      const toUpdate: { id: string; patch: Record<string, unknown> }[] = [];
      let unchanged = 0;

      const maxItem: Record<string, number> = {};
      if (target.key === "daily_activities") {
        for (const e of existing) {
          const d = String(e.activity_date);
          maxItem[d] = Math.max(maxItem[d] || 0, Number(e.item_no || 0));
        }
      }

      const toInsert: Record<string, unknown>[] = [];
      let duplicates = 0;

      for (const r of valid) {
        const key = dedupeKey(target, r.record);
        if (target.updateExisting && byKey.has(key)) {
          const old = byKey.get(key);
          const patch: Record<string, unknown> = {};
          for (const f of target.fields) {
            const nv = r.record[f.key];
            if (nv === null || nv === "" || nv === undefined) continue; // boş hücre mevcut değeri silmez
            const ov = old[f.key];
            const same = f.type === "number" ? Math.abs(Number(ov) - Number(nv)) < 0.005 : String(ov ?? "") === String(nv);
            if (!same) patch[f.key] = nv;
          }
          const birlesik: Record<string, unknown> = { ...old, ...patch };
          bagla(birlesik);
          if (birlesik.customer_order_id && String(old.customer_order_id ?? "") !== String(birlesik.customer_order_id)) {
            patch.customer_order_id = birlesik.customer_order_id;
            patch.is_emri_no = birlesik.is_emri_no;
          }
          if (Object.keys(patch).length) toUpdate.push({ id: String(old.id), patch });
          else unchanged++;
          continue;
        }
        if (seen.has(key)) {
          duplicates++;
          continue;
        }
        seen.add(key);

        const rec: Record<string, unknown> = { ...r.record };
        if (target.key === "daily_activities") {
          const d = String(rec.activity_date);
          maxItem[d] = (maxItem[d] || 0) + 1;
          rec.item_no = maxItem[d];
          rec.created_by = "Excel aktarımı";
        }
        bagla(rec);
        toInsert.push(rec);
      }

      let inserted = 0;
      for (let i = 0; i < toInsert.length; i += 100) {
        const chunk = toInsert.slice(i, i + 100);
        const { error } = await supabase.from(target.table).insert(chunk);
        if (error) {
          setResult({
            ok: false,
            lines: [
              `Kayıt hatası: ${error.message}`,
              `${inserted} kayıt eklendi, geri kalanı eklenmedi. Aynı dosyayı tekrar yüklerseniz eklenenler atlanır.`,
            ],
          });
          setBusy(false);
          return;
        }
        inserted += chunk.length;
      }

      let updated = 0;
      for (let i = 0; i < toUpdate.length; i += 5) {
        const res = await Promise.all(toUpdate.slice(i, i + 5).map((u) => supabase.from(target.table).update(u.patch).eq("id", u.id)));
        const bad = res.find((x: any) => x.error);
        if (bad) {
          setResult({ ok: false, lines: [`Güncelleme hatası: ${(bad as any).error.message}`, `${inserted} kayıt eklendi, ${updated} kayıt güncellendi, geri kalanı yapılmadı. Aynı dosyayı tekrar yükleyebilirsiniz.`] });
          setBusy(false);
          return;
        }
        updated += res.length;
      }

      saveMapping(target.key, mapping, headers);

      const lines = [`${inserted} kayıt eklendi.`];
      if (updated) lines.push(`${updated} mevcut kayıt güncellendi.`);
      if (unchanged) lines.push(`${unchanged} kayıt zaten aynı olduğu için değişmedi.`);
      if (duplicates) lines.push(`${duplicates} kayıt sistemde zaten olduğu için atlandı.`);
      if (invalid.length) lines.push(`${invalid.length} satır hatalı olduğu için eklenmedi.`);
      setResult({ ok: true, lines });
    } catch (err: any) {
      setResult({ ok: false, lines: ["İşlem hatası: " + (err?.message || err)] });
    }
    setBusy(false);
  }

  const previewRows = records.slice(0, 15);
  const hasFile = rows.length > 0;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 bg-slate-100 p-4 md:p-8 overflow-x-auto">
        <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 text-slate-900">
          <h1 className="text-3xl font-bold">Excel'den Veri Aktar</h1>
          <p className="text-slate-600 mt-2">
            Başka programdan indirdiğiniz Excel dosyasını yükleyin. Sütunlar otomatik eşleşir, kaydetmeden önce
            sonucu görürsünüz.
          </p>

          <div className="mt-6">
            <input
              type="file"
              accept=".xlsx,.xls,.xlsm,.csv"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="block w-full text-sm border border-slate-300 rounded-xl p-3 bg-white"
            />
          </div>

          {hasFile && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Aktarılacak yer</label>
                  <select
                    value={targetKey}
                    onChange={(e) => changeTarget(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3"
                  >
                    {TARGETS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {Object.keys(sheets).length > 1 && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Sayfa</label>
                    <select
                      value={sheetName}
                      onChange={(e) => pickSheet(e.target.value, sheets)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3"
                    >
                      {Object.keys(sheets).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Başlık satırı (Excel satır no)</label>
                  <input
                    type="number"
                    min={1}
                    value={headerIdx + 1}
                    onChange={(e) => changeHeaderRow(Number(e.target.value) || 1)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3"
                  />
                </div>
              </div>

              {note && <p className="text-sm text-slate-600 mt-3">{note}</p>}
              <p className="text-xs text-slate-500 mt-1">
                Dosya: {fileName} · {rows.length - headerIdx - 1} veri satırı
              </p>

              <h2 className="text-lg font-bold mt-8">Sütun eşleştirme</h2>
              <p className="text-sm text-slate-600">
                Sol taraf sistemdeki alan, sağ taraf Excel'deki sütundur. Yanlış eşleşeni değiştirebilirsiniz.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                {target.fields.map((f) => (
                  <div key={f.key}>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {f.label}
                      {f.required && <span className="text-red-600"> *</span>}
                    </label>
                    <select
                      value={mapping[f.key] == null ? "" : String(mapping[f.key])}
                      onChange={(e) => changeMapping(f.key, e.target.value)}
                      className={`w-full bg-white border rounded-xl px-4 py-3 ${
                        f.required && mapping[f.key] == null ? "border-red-400" : "border-slate-300"
                      }`}
                    >
                      <option value="">— Excel'de yok —</option>
                      {headers.map((h, i) => (
                        <option key={i} value={i}>
                          {colLetter(i)}: {h || "(başlıksız)"}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {missingRequired.length > 0 && (
                <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                  Zorunlu alan eşleşmedi: {missingRequired.map((f) => f.label).join(", ")}. Bu alanlar için bir sütun seçin.
                </p>
              )}

              {isImalat ? (
                <ImalatPanel
                  rows={rows}
                  headerIdx={headerIdx}
                  mapping={mapping}
                  missingRequired={missingRequired.length > 0}
                  onImported={() => saveMapping(target.key, mapping, headers)}
                />
              ) : isAgirlik ? (
                <AgirlikPanel
                  rows={rows}
                  headerIdx={headerIdx}
                  mapping={mapping}
                  onImported={() => saveMapping(target.key, mapping, headers)}
                />
              ) : (
              <>
              <h2 className="text-lg font-bold mt-8">Önizleme</h2>
              <p className="text-sm text-slate-600">
                <b className="text-emerald-700">{valid.length}</b> satır eklenmeye hazır
                {invalid.length > 0 && (
                  <>
                    , <b className="text-red-700">{invalid.length}</b> satır hatalı (eklenmez)
                  </>
                )}
                . {target.updateExisting
                  ? "Sistemde aynı kayıt varsa Excel'de dolu olan değerler üzerine yazılır, boş hücreler sistemdekini silmez."
                  : "Sistemde zaten olan kayıtlar eklenirken atlanır."}
              </p>

              <div className="overflow-x-auto mt-3 border border-slate-200 rounded-xl">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-left">Excel satır</th>
                      {target.fields.map((f) => (
                        <th key={f.key} className="px-3 py-2 text-left whitespace-nowrap">
                          {f.label}
                        </th>
                      ))}
                      <th className="px-3 py-2 text-left">Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => (
                      <tr key={r.excelRow} className={r.problems.length ? "bg-red-50" : "border-t border-slate-100"}>
                        <td className="px-3 py-2">{r.excelRow}</td>
                        {target.fields.map((f) => (
                          <td key={f.key} className="px-3 py-2 whitespace-nowrap">
                            {r.record[f.key] === null || r.record[f.key] === "" ? "—" : String(r.record[f.key])}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-red-700">{r.problems.join("; ")}</td>
                      </tr>
                    ))}
                    {previewRows.length === 0 && (
                      <tr>
                        <td colSpan={target.fields.length + 2} className="px-3 py-6 text-center text-slate-500">
                          Eşleşen veri satırı yok. Başlık satırını veya sütun eşleştirmesini kontrol edin.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {records.length > previewRows.length && (
                <p className="text-xs text-slate-500 mt-1">İlk {previewRows.length} satır gösteriliyor.</p>
              )}

              {invalid.length > 0 && (
                <details className="mt-4 text-sm">
                  <summary className="cursor-pointer font-semibold text-red-700">
                    Hatalı satırlar ({invalid.length})
                  </summary>
                  <ul className="mt-2 space-y-1 max-h-64 overflow-auto">
                    {invalid.slice(0, 200).map((r) => (
                      <li key={r.excelRow}>
                        Satır {r.excelRow}: {r.problems.join("; ")}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  onClick={runImport}
                  disabled={busy || valid.length === 0 || missingRequired.length > 0}
                  className="bg-slate-900 text-white font-semibold rounded-xl px-6 py-3 disabled:opacity-40"
                >
                  {busy ? "Aktarılıyor…" : `${valid.length} kaydı sisteme aktar`}
                </button>
              </div>

              {result && (
                <div
                  className={`mt-4 rounded-xl border p-4 text-sm ${
                    result.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {result.lines.map((l, i) => (
                    <p key={i}>{l}</p>
                  ))}
                </div>
              )}
              </>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
