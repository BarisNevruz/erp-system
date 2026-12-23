/**
 * Excel (.xlsx) ve PDF indirme yardımcıları.
 * PDF, tarayıcının yazdırma penceresiyle üretilir ("PDF olarak kaydet" seçilir);
 * bu yöntem Türkçe karakterleri (ğ, ş, İ, ı) sorunsuz basar.
 */

import { IMZA, IMZA_CSS, IMZA_HTML } from "./imza";
import type { GrafikTanimi } from "./xlsx-yaz";
import { disaAktarmaIzni } from "./yetki-istemci";

export type { GrafikTanimi };

export type ExportRow = Record<string, string | number | null | undefined>;

export function fileStamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

export function slugName(s: string) {
  return (
    s
      .toLocaleLowerCase("tr-TR")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "liste"
  );
}

function sheetName(name: string, used: Set<string>) {
  let n = name.replace(/[\[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Sayfa";
  let i = 2;
  const base = n;
  while (used.has(n.toLocaleLowerCase("tr-TR"))) {
    n = base.slice(0, 28) + " " + i++;
  }
  used.add(n.toLocaleLowerCase("tr-TR"));
  return n;
}

/** Bir veya birden fazla sayfalı .xlsx dosyası indirir. Sayfaya grafik tanımı verilirse grafik, tablodaki hücrelere bağlı olarak eklenir. */
export async function exportXlsx(
  sheets: { name: string; rows: ExportRow[]; grafikler?: GrafikTanimi[] }[],
  filename: string
) {
  if (!disaAktarmaIzni()) return;
  const ad = filename.endsWith(".xlsx") ? filename : filename + ".xlsx";
  try {
    const { xlsxUret, blobIndir } = await import("./xlsx-yaz");
    blobIndir(await xlsxUret(sheets), ad);
    return;
  } catch (e) {
    console.error("Biçimli Excel üretilemedi, düz Excel'e dönülüyor", e);
  }
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  wb.Props = { Author: IMZA, LastAuthor: IMZA, Company: IMZA };
  const used = new Set<string>();
  sheets.forEach((s) => {
    const veri: ExportRow[] = s.rows.length ? s.rows : [{ Bilgi: "Kayıt yok" }];
    const header = Object.keys(veri[0]);
    const aoa: (string | number | null | undefined)[][] = [[IMZA], header, ...veri.map((r) => header.map((h) => r[h]))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = header.map((h) => {
      const max = s.rows.reduce((m, r) => Math.max(m, String(r[h] ?? "").length), h.length);
      return { wch: Math.min(Math.max(max + 2, 8), 60) };
    });
    XLSX.utils.book_append_sheet(wb, ws, sheetName(s.name, used));
  });
  XLSX.writeFile(wb, ad);
}

function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Başlık ve satırlardan yazdırılabilir (PDF'e kaydedilebilir) bir sayfa açar. */
export function printPdf(title: string, header: string[], rows: (string | number)[][], note?: string) {
  if (!disaAktarmaIzni()) return;
  const win = window.open("", "_blank");
  if (!win) {
    alert("PDF penceresi açılamadı. Tarayıcınızın açılır pencere engelini bu site için kapatın.");
    return;
  }
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
@page { size: A4 landscape; margin: 10mm; }
body { font-family: Arial, Helvetica, sans-serif; color:#111827; margin:0; padding:16px; }
h1 { font-size:18px; margin:0 0 2px; }
p { color:#4b5563; margin:0 0 12px; font-size:12px; }
table { width:100%; border-collapse:collapse; font-size:10px; }
th, td { border:1px solid #d1d5db; padding:4px 5px; text-align:left; vertical-align:top; }
th { background:#f3f4f6; }
thead { display: table-header-group; }
${IMZA_CSS}
tr { page-break-inside: avoid; }
</style></head><body>
${IMZA_HTML}
<h1>${esc(title)}</h1>
<p>Rapor tarihi: ${new Date().toLocaleDateString("tr-TR")} · ${rows.length} kayıt${note ? " · " + esc(note) : ""}</p>
<table><thead><tr>${header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<script>window.onload=function(){setTimeout(function(){window.print();},300);};</script>
</body></html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

/** ExportRow listesini PDF'e çevirir. */
export function printRowsPdf(title: string, rows: ExportRow[], note?: string) {
  if (!disaAktarmaIzni()) return;
  const header = Object.keys(rows[0] || {});
  printPdf(
    title,
    header,
    rows.map((r) => header.map((h) => (r[h] ?? "") as string | number)),
    note
  );
}

/**
 * Ekrandaki görünümü (kartlar, grafikler, tablolar) aynen yazdırılabilir rapora çevirir.
 * govde: hazır HTML (grafikler react-dom/server ile üretilir).
 */
export function printRapor(title: string, govde: string, note?: string) {
  if (!disaAktarmaIzni()) return;
  const win = window.open("", "_blank");
  if (!win) {
    alert("PDF penceresi açılamadı. Tarayıcınızın açılır pencere engelini bu site için kapatın.");
    return;
  }
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
@page { size: A4 landscape; margin: 10mm; }
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:16px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:20px;margin:0 0 2px}h2{font-size:14px;margin:0 0 8px;color:#1e293b}
.alt{color:#475569;margin:0 0 12px;font-size:12px}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
.kpi .g{border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px}
.kpi .g h3{margin:0 0 4px;font-size:12px;color:#1e293b}
.kpi .s{display:flex;justify-content:space-between;font-size:12px;padding:2px 0;border-top:1px solid #f1f5f9}
.kpi .s b{font-size:13px}
.kart{border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:12px;break-inside:avoid;page-break-inside:avoid}
.iki{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.text-slate-500{color:#64748b}.text-slate-600{color:#475569}.text-slate-800{color:#1e293b}.text-slate-900{color:#0f172a}
table{width:100%;border-collapse:collapse;font-size:10px}
th,td{border:1px solid #d1d5db;padding:3px 5px;text-align:left;vertical-align:top}
th{background:#1c5fc4;color:#fff}
thead{display:table-header-group}tr{page-break-inside:avoid}
${IMZA_CSS}
</style></head><body>${IMZA_HTML}
<h1>${esc(title)}</h1>
<p class="alt">Rapor tarihi: ${new Date().toLocaleDateString("tr-TR")}${note ? " · " + esc(note) : ""}</p>
${govde}
<script>window.onload=function(){setTimeout(function(){window.print();},400);};</script>
</body></html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

/** Başlık + satırlardan rapor tablosu (printRapor gövdesi için). */
export function raporTablo(header: string[], rows: (string | number)[][]) {
  return `<table><thead><tr>${header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
}
