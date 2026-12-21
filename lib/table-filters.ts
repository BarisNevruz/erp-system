/**
 * Sistemdeki tüm tablolara sütun bazlı filtre ekler (React'e dokunmadan, DOM üzerinden).
 *
 * - Başlık satırının altına bir filtre satırı eklenir.
 *   Az çeşitli sütunlar (durum, müşteri, ürün tipi gibi) açılır liste, diğerleri yazı kutusu olur.
 * - Başlıklar sabit kalır; tablo uzunsa kendi içinde kaydırılır.
 * - Tablo verisi yeniden çizilince (kayıt ekleme, silme, yenileme) filtre korunur.
 * - Bir tabloyu hariç tutmak için tabloya veya üstüne data-tf-skip özniteliği verin.
 */

const MIN_ROWS = 5; // bundan az satırlı tablolara filtre eklenmez
const MAX_SELECT_OPTIONS = 15;
const MAX_OPTION_LENGTH = 40;
const SCROLL_MAX_HEIGHT = "72vh";
const NO_FILTER_HEADERS = ["işlem", "işlemler", "islem", "seç", "sec", ""];

type TableState = {
  values: string[]; // sütun başına süzgeç değeri
};

import { exportXlsx, fileStamp, printPdf, slugName } from "@/lib/export";

const states = new WeakMap<HTMLTableElement, TableState>();

function norm(s: string) {
  return s.replace(/\s+/g, " ").trim().toLocaleLowerCase("tr-TR");
}

function cellText(cell: Element) {
  const c = cell.cloneNode(true) as HTMLElement;
  c.querySelectorAll("input,textarea").forEach((el) => {
    el.replaceWith(document.createTextNode((el as HTMLInputElement).value || ""));
  });
  c.querySelectorAll("select").forEach((el) => {
    const sel = el as HTMLSelectElement;
    el.replaceWith(document.createTextNode(sel.selectedOptions[0]?.text || ""));
  });
  return (c.textContent || "").replace(/\s+/g, " ").trim();
}

function tableTitle(table: HTMLTableElement) {
  const heads = Array.from(document.querySelectorAll("h1,h2,h3")).filter(
    (h) =>
      !h.closest("aside") &&
      !!(h.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING)
  );
  const last = heads[heads.length - 1];
  const t = (last?.textContent || "").trim();
  return t || document.title || "Liste";
}

/** Tablodaki (süzülmüş) görünür satırları; işlem sütunları hariç. */
function tableData(table: HTMLTableElement) {
  const header = headerRowOf(table);
  if (!header) return { head: [] as string[], body: [] as string[][] };
  const cols = header.cells.length;
  const keep: number[] = [];
  const head: string[] = [];
  for (let i = 0; i < cols; i++) {
    const t = (header.cells[i].textContent || "").replace(/\s+/g, " ").trim();
    if (NO_FILTER_HEADERS.includes(norm(t))) continue;
    keep.push(i);
    head.push(t);
  }
  const body = dataRowsOf(table, cols)
    .filter((r) => r.getAttribute("data-tf-hidden") !== "1")
    .map((r) => keep.map((i) => cellText(r.cells[i])));
  return { head, body };
}

async function downloadTableXlsx(table: HTMLTableElement) {
  const { head, body } = tableData(table);
  const title = tableTitle(table);
  const used = new Map<string, number>();
  const keys = head.map((h) => {
    const n = (used.get(h) || 0) + 1;
    used.set(h, n);
    return n > 1 ? `${h} (${n})` : h;
  });
  const rows = body.map((r) => {
    const o: Record<string, string | number> = {};
    r.forEach((v, i) => {
      const num = v !== "" && /^-?\d+([.,]\d+)?$/.test(v) && !/^0\d/.test(v) ? Number(v.replace(",", ".")) : v;
      o[keys[i]] = num;
    });
    return o;
  });
  await exportXlsx([{ name: title, rows }], `${slugName(title)}-${fileStamp()}`);
}

function downloadTablePdf(table: HTMLTableElement) {
  const { head, body } = tableData(table);
  const filtered = (states.get(table)?.values || []).some((v) => v);
  printPdf(tableTitle(table), head, body, filtered ? "Filtreye göre süzülmüş liste" : undefined);
}

function headerRowOf(table: HTMLTableElement): HTMLTableRowElement | null {
  const thead = table.tHead;
  if (!thead) return null;
  const rows = Array.from(thead.rows).filter((r) => !r.hasAttribute("data-tf-row"));
  return rows.length ? rows[rows.length - 1] : null;
}

function dataRowsOf(table: HTMLTableElement, cols: number) {
  const out: HTMLTableRowElement[] = [];
  Array.from(table.tBodies).forEach((tb) => {
    Array.from(tb.rows).forEach((r) => {
      if (r.cells.length === cols) out.push(r);
    });
  });
  return out;
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  let p = el.parentElement;
  while (p && p !== document.body) {
    const o = getComputedStyle(p).overflowX;
    const oy = getComputedStyle(p).overflowY;
    if (o === "auto" || o === "scroll" || oy === "auto" || oy === "scroll") return p;
    p = p.parentElement;
  }
  return null;
}

function bgOf(el: Element) {
  const c = getComputedStyle(el).backgroundColor;
  return !c || c === "transparent" || c === "rgba(0, 0, 0, 0)" ? "#f8fafc" : c;
}

function controlStyle(el: HTMLElement) {
  el.style.cssText =
    "width:100%;min-width:70px;box-sizing:border-box;font:inherit;font-size:12px;font-weight:400;" +
    "padding:3px 6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;";
}

function buildControl(
  table: HTMLTableElement,
  col: number,
  options: string[] | null,
  current: string,
  onChange: () => void
) {
  const st = states.get(table)!;
  let el: HTMLInputElement | HTMLSelectElement;
  if (options) {
    const sel = document.createElement("select");
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "Tümü";
    sel.appendChild(all);
    options.forEach((o) => {
      const op = document.createElement("option");
      op.value = o;
      op.textContent = o;
      sel.appendChild(op);
    });
    sel.value = options.includes(current) ? current : "";
    sel.addEventListener("change", () => {
      st.values[col] = sel.value;
      onChange();
    });
    el = sel;
  } else {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.placeholder = "Filtre";
    inp.value = current;
    inp.addEventListener("input", () => {
      st.values[col] = inp.value;
      onChange();
    });
    el = inp;
  }
  controlStyle(el);
  el.setAttribute("data-tf-ctl", String(col));
  el.setAttribute("aria-label", "Sütun filtresi");
  return el;
}

function applyFilters(table: HTMLTableElement) {
  const header = headerRowOf(table);
  if (!header) return;
  const cols = header.cells.length;
  const st = states.get(table);
  if (!st) return;
  const rows = dataRowsOf(table, cols);
  const active = st.values.map((v, i) => ({ i, v: norm(v || ""), exact: false }));
  const selects = table.querySelectorAll("select[data-tf-ctl]");
  const exactCols = new Set<number>();
  selects.forEach((s) => exactCols.add(Number(s.getAttribute("data-tf-ctl"))));

  let shown = 0;
  rows.forEach((r) => {
    let ok = true;
    for (const a of active) {
      if (!a.v) continue;
      const t = norm(cellText(r.cells[a.i]));
      if (exactCols.has(a.i) ? t !== a.v : !t.includes(a.v)) {
        ok = false;
        break;
      }
    }
    const hidden = r.getAttribute("data-tf-hidden") === "1";
    if (ok && hidden) {
      r.style.display = "";
      r.removeAttribute("data-tf-hidden");
    } else if (!ok && !hidden) {
      r.style.display = "none";
      r.setAttribute("data-tf-hidden", "1");
    }
    if (ok) shown++;
  });

  updateCaption(table, shown, rows.length);
}

function updateCaption(table: HTMLTableElement, shown: number, total: number) {
  let cap = table.querySelector(":scope > caption[data-tf-caption]") as HTMLTableCaptionElement | null;
  if (!cap) {
    cap = document.createElement("caption");
    cap.setAttribute("data-tf-caption", "1");
    cap.style.cssText =
      "caption-side:top;text-align:left;padding:4px 6px;font-size:12px;color:#475569;";
    const span = document.createElement("span");
    span.setAttribute("data-tf-count", "1");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Filtreleri temizle";
    btn.style.cssText =
      "margin-left:10px;font-size:12px;color:#2563eb;text-decoration:underline;background:none;border:0;cursor:pointer;display:none;";
    btn.setAttribute("data-tf-clear", "1");
    btn.addEventListener("click", () => {
      const st = states.get(table);
      if (st) st.values = st.values.map(() => "");
      table.querySelectorAll("[data-tf-ctl]").forEach((c) => {
        (c as HTMLInputElement | HTMLSelectElement).value = "";
      });
      applyFilters(table);
    });
    cap.appendChild(span);
    cap.appendChild(btn);
    const mk = (label: string, color: string, fn: () => void) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("data-tf-export", label);
      b.style.cssText = `margin-left:10px;font-size:12px;padding:2px 10px;border-radius:6px;border:0;cursor:pointer;color:#fff;background:${color};`;
      b.addEventListener("click", fn);
      return b;
    };
    cap.appendChild(mk("Excel", "#059669", () => void downloadTableXlsx(table)));
    cap.appendChild(mk("PDF", "#e11d48", () => downloadTablePdf(table)));
    table.insertBefore(cap, table.firstChild);
  }
  const st = states.get(table);
  const filtered = !!st && st.values.some((v) => v);
  const span = cap.querySelector("[data-tf-count]") as HTMLElement;
  span.textContent = filtered ? `${shown} / ${total} kayıt gösteriliyor` : `${total} kayıt`;
  (cap.querySelector("[data-tf-clear]") as HTMLElement).style.display = filtered ? "" : "none";
}

function enhance(table: HTMLTableElement) {
  if (table.closest("[data-tf-skip]")) return;
  const header = headerRowOf(table);
  if (!header) return;
  const cols = header.cells.length;
  if (cols < 2) return;
  if (Array.from(header.cells).some((c) => c.colSpan > 1)) return;

  const rows = dataRowsOf(table, cols);
  const thead = table.tHead!;
  let frow = thead.querySelector(":scope > tr[data-tf-row]") as HTMLTableRowElement | null;

  if (rows.length < 1) return;

  let st = states.get(table);
  if (!st) {
    st = { values: new Array(cols).fill("") };
    states.set(table, st);
  }
  if (st.values.length !== cols) st.values = new Array(cols).fill("");

  // Az satırlı tablolarda yalnızca indirme düğmeleri gösterilir.
  if (rows.length < MIN_ROWS && !frow) {
    updateCaption(table, rows.length, rows.length);
    return;
  }

  if (!frow) {
    frow = document.createElement("tr");
    frow.setAttribute("data-tf-row", "1");
    thead.appendChild(frow);
  }
  // Başlık sayısı değiştiyse filtre satırını yeniden kur.
  if (frow.cells.length !== cols) {
    frow.innerHTML = "";
    for (let i = 0; i < cols; i++) frow.appendChild(document.createElement("th"));
  }

  const rerun = () => applyFilters(table);

  for (let c = 0; c < cols; c++) {
    const th = frow.cells[c];
    const title = norm(header.cells[c].textContent || "");
    if (NO_FILTER_HEADERS.includes(title)) {
      th.innerHTML = "";
      continue;
    }
    const distinct = new Set<string>();
    let tooLong = false;
    rows.forEach((r) => {
      const t = cellText(r.cells[c]);
      if (t.length > MAX_OPTION_LENGTH) tooLong = true;
      distinct.add(t);
    });
    const useSelect =
      !tooLong && distinct.size > 1 && distinct.size <= MAX_SELECT_OPTIONS && rows.length >= MIN_ROWS;
    const options = useSelect
      ? Array.from(distinct).sort((a, b) => a.localeCompare(b, "tr"))
      : null;
    const key = options ? "s:" + options.join("\u0001") : "t";
    const cur = th.firstElementChild as HTMLElement | null;
    if (cur && th.getAttribute("data-tf-key") === key) continue;
    th.innerHTML = "";
    th.setAttribute("data-tf-key", key);
    th.appendChild(buildControl(table, c, options, st.values[c] || "", rerun));
  }

  // Sabit başlıklar ve kaydırma
  const sp = scrollParent(table);
  if (sp) {
    sp.style.maxHeight = SCROLL_MAX_HEIGHT;
    sp.style.overflowY = "auto";
  }
  const h1 = header.getBoundingClientRect().height;
  Array.from(header.cells).forEach((cell) => {
    const e = cell as HTMLElement;
    e.style.position = "sticky";
    e.style.top = "0";
    e.style.zIndex = "3";
    e.style.background = bgOf(header);
  });
  Array.from(frow.cells).forEach((cell) => {
    const e = cell as HTMLElement;
    e.style.position = "sticky";
    e.style.top = `${Math.round(h1)}px`;
    e.style.zIndex = "3";
    e.style.background = bgOf(header);
    e.style.padding = "4px 6px";
    e.style.fontWeight = "400";
  });

  applyFilters(table);
}

function scan() {
  document.querySelectorAll("table").forEach((t) => {
    try {
      enhance(t as HTMLTableElement);
    } catch {
      /* bir tablo bozulsa da sayfa çalışmaya devam etsin */
    }
  });
}

/** Filtreleri başlatır; geri dönen fonksiyon durdurur. */
export function startTableFilters() {
  let raf = 0;
  let busy = false;
  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      busy = true;
      obs.disconnect();
      scan();
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      busy = false;
    });
  };
  const obs = new MutationObserver(() => {
    if (!busy) schedule();
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();
  return () => {
    obs.disconnect();
    if (raf) cancelAnimationFrame(raf);
  };
}
