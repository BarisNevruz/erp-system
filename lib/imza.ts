/**
 * Tüm çıktılarda (yazdırma/PDF, Excel) gösterilen imza.
 * Yazdırmada sayfanın dört köşesinde, Excel'de her sayfanın A1 hücresinde yer alır.
 */
import { aramaliSecimKur } from "@/lib/aramali-secim";

export const IMZA = "BARIŞ NEVRUZ";

export const IMZA_CSS = `
.imza-koseler{display:none}
@media print{
  .imza-koseler{display:block}
  .imza-koseler span{position:fixed;font:700 9px Arial,Helvetica,sans-serif;letter-spacing:.06em;color:#111;z-index:2147483647}
  .imza-koseler .k1{top:3mm;left:5mm}
  .imza-koseler .k2{top:3mm;right:5mm}
  .imza-koseler .k3{bottom:3mm;left:5mm}
  .imza-koseler .k4{bottom:3mm;right:5mm}
}`;

export const IMZA_HTML = `<div class="imza-koseler" aria-hidden="true"><span class="k1">${IMZA}</span><span class="k2">${IMZA}</span><span class="k3">${IMZA}</span><span class="k4">${IMZA}</span></div>`;

/** Aynı kaynaktan bir belgeye (ör. iframe içindeki program) köşe imzasını ekler; programın dosyasına dokunmaz. */
export function imzaEkle(doc: Document | null | undefined) {
  if (!doc || !doc.body) return;
  aramaliSecimKur(doc); // Araçlar'daki uzun listelerde de arama
  if (doc.getElementById("imza-stil")) return;
  const st = doc.createElement("style");
  st.id = "imza-stil";
  st.textContent = IMZA_CSS;
  doc.head.appendChild(st);
  const wrap = doc.createElement("div");
  wrap.innerHTML = IMZA_HTML;
  if (wrap.firstElementChild) doc.body.appendChild(wrap.firstElementChild);
}

/** Excel satırları: A1 imza, 2. satır başlıklar, altı veriler. */
export function imzaliSatirlar(rows: Record<string, unknown>[]): unknown[][] {
  const header = Object.keys(rows[0] || {});
  return [[IMZA], header, ...rows.map((r) => header.map((h) => r[h]))];
}
