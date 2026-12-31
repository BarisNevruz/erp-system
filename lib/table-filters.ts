/**
 * Sistemdeki tüm tablolara sütun bazlı filtre ekler (React'e dokunmadan, DOM üzerinden).
 *
 * - Başlık satırının altına bir filtre satırı eklenir.
 *   Az çeşitli sütunlar (durum, müşteri, ürün tipi gibi) açılır liste, diğerleri yazı kutusu olur.
 * - Başlıklar sabit kalır; tablo uzunsa kendi içinde kaydırılır.
 * - Tablo verisi yeniden çizilince (kayıt ekleme, silme, yenileme) filtre korunur.
 * - 30 satırdan uzun her tablo kendiliğinden sayfalanır (data-tf-nopage ile kapatılır).
 * - Bir tabloyu hariç tutmak için tabloya veya üstüne data-tf-skip özniteliği verin.
 */

const MIN_ROWS = 5; // bundan az satırlı tablolara filtre eklenmez
/** Tarih listesinde en yeni üstte, diğerlerinde alfabe sırası. */
function secenekSirasi(l: string[]) {
  const gun = (t: string) => t.match(/^(\d{4})-(\d{2})-(\d{2})/)?.slice(1, 4).join("") ?? t.match(/^(\d{2})\.(\d{2})\.(\d{4})/)?.slice(1, 4).reverse().join("");
  const tarihli = l.some(gun) && l.every((t) => gun(t) || !t.replace("-", "").trim());
  return l.sort((a, b) => (tarihli ? (gun(b) || "").localeCompare(gun(a) || "") : a.localeCompare(b, "tr")));
}
const MAX_SELECT_OPTIONS = 15;
const MAX_OPTION_LENGTH = 40;
const SCROLL_MAX_HEIGHT = "72vh";
const NO_FILTER_HEADERS = ["işlem", "işlemler", "islem", "seç", "sec", ""];

type TableState = {
  values: string[]; // sütun başına süzgeç değeri
  page: number; // sayfalama açıksa geçerli sayfa (0'dan başlar)
  size: number; // sayfa başına satır; 0 = tümü
};

const PAGE_SIZES = [15, 30, 60, 0]; // 0 = Tümü
const AUTO_PAGE_MIN_ROWS = 30;

import { exportXlsx, fileStamp, printPdf, slugName } from "@/lib/export";
import { yetkiVarMi } from "@/lib/yetki-istemci";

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

function bgOf(el: HTMLElement): string {
  // Renk satırda değil başlık grubunda (thead) verilmiş olabilir; beyaz yazı açık zeminde kaybolmasın.
  for (let e: HTMLElement | null = el; e && e.tagName !== "TABLE"; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor;
    if (c && c !== "transparent" && c !== "rgba(0, 0, 0, 0)") return c;
  }
  return "#f8fafc";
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
      st.page = 0;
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
      st.page = 0;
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

  const matched: HTMLTableRowElement[] = [];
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
    if (ok) {
      r.removeAttribute("data-tf-hidden");
      matched.push(r);
    } else {
      r.setAttribute("data-tf-hidden", "1");
    }
  });

  // Sayfalama (yalnızca tabloda data-tf-page varsa): süzülmüş satırlar sayfalara bölünür.
  // Dışa aktarma ve yazdırma süzülmüş TÜM satırları kullanır; sadece ekranda sayfa gösterilir.
  const paged = table.hasAttribute("data-tf-page") && st.size > 0;
  const pages = paged ? Math.max(1, Math.ceil(matched.length / st.size)) : 1;
  if (st.page > pages - 1) st.page = pages - 1;
  if (st.page < 0) st.page = 0;
  const lo = paged ? st.page * st.size : 0;
  const hi = paged ? lo + st.size : matched.length;
  const visible = new Set(matched.slice(lo, hi));
  rows.forEach((r) => {
    const filteredOut = r.getAttribute("data-tf-hidden") === "1";
    const pagedOut = !filteredOut && !visible.has(r);
    if (pagedOut) r.setAttribute("data-tf-paged", "1");
    else r.removeAttribute("data-tf-paged");
    r.style.display = filteredOut || pagedOut ? "none" : "";
  });

  const shown = matched.length;
  renderPager(table, shown, pages, st);
  updateCaption(table, shown, rows.length);
}

function pagerAnchor(table: HTMLTableElement): HTMLElement {
  return scrollParent(table) || table;
}

function renderPager(table: HTMLTableElement, total: number, pages: number, st: TableState) {
  const anchor = pagerAnchor(table);
  let el = anchor.nextElementSibling as HTMLElement | null;
  if (el && !el.hasAttribute("data-tf-pager")) el = null;

  if (!table.hasAttribute("data-tf-page")) {
    el?.remove();
    return;
  }
  const sig = `${st.page}|${pages}|${st.size}|${total}`;
  if (el && el.getAttribute("data-tf-sig") === sig) return;
  if (!el) {
    el = document.createElement("div");
    el.setAttribute("data-tf-pager", "1");
    el.setAttribute("data-tf-noprint", "1");
    el.style.cssText =
      "display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 12px;font-size:13px;" +
      "border-top:1px solid #e2e8f0;color:#475569;";
    anchor.insertAdjacentElement("afterend", el);
  }
  el.setAttribute("data-tf-sig", sig);
  el.innerHTML = "";

  const btn = (label: string, title: string, target: number, disabled: boolean) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.title = title;
    b.disabled = disabled;
    b.style.cssText =
      "min-width:32px;padding:3px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;" +
      `cursor:${disabled ? "default" : "pointer"};opacity:${disabled ? "0.45" : "1"};`;
    b.addEventListener("click", () => {
      st.page = target;
      applyFilters(table);
    });
    return b;
  };

  const sizeOn = st.size > 0 && total > st.size;
  if (sizeOn) {
    el.appendChild(btn("«", "İlk sayfa", 0, st.page === 0));
    el.appendChild(btn("‹", "Önceki sayfa", st.page - 1, st.page === 0));
    const info = document.createElement("span");
    info.textContent = `Sayfa ${st.page + 1} / ${pages}`;
    info.style.cssText = "padding:0 6px;color:#0f172a;font-weight:600;";
    el.appendChild(info);
    el.appendChild(btn("›", "Sonraki sayfa", st.page + 1, st.page >= pages - 1));
    el.appendChild(btn("»", "Son sayfa", pages - 1, st.page >= pages - 1));
  }

  const lab = document.createElement("label");
  lab.style.cssText = "margin-left:auto;display:flex;align-items:center;gap:6px;";
  lab.appendChild(document.createTextNode("Sayfada"));
  const sel = document.createElement("select");
  sel.setAttribute("aria-label", "Sayfa başına kayıt");
  controlStyle(sel);
  sel.style.width = "auto";
  sel.style.minWidth = "0";
  PAGE_SIZES.forEach((n) => {
    const o = document.createElement("option");
    o.value = String(n);
    o.textContent = n === 0 ? "Tümü" : String(n);
    sel.appendChild(o);
  });
  sel.value = String(st.size);
  sel.addEventListener("change", () => {
    st.size = Number(sel.value);
    st.page = 0;
    applyFilters(table);
  });
  lab.appendChild(sel);
  el.appendChild(lab);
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
      if (st) {
        st.values = st.values.map(() => "");
        st.page = 0;
      }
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
  const disa = yetkiVarMi("disa_aktar");
  cap.querySelectorAll<HTMLElement>("[data-tf-export]").forEach((b) => {
    b.style.display = disa ? "" : "none";
  });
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

  // Uzun tablolar (30 satırdan çok) kendiliğinden sayfalanır; sürekli aşağı kaydırmaya gerek kalmaz.
  if (!table.hasAttribute("data-tf-page") && !table.hasAttribute("data-tf-nopage") && rows.length > AUTO_PAGE_MIN_ROWS) {
    table.setAttribute("data-tf-page", "15");
  }

  let st = states.get(table);
  if (!st) {
    const attr = Number(table.getAttribute("data-tf-page"));
    st = { values: new Array(cols).fill(""), page: 0, size: attr > 0 ? attr : 15 };
    states.set(table, st);
  }
  if (st.values.length !== cols) st.values = new Array(cols).fill("");

  // Süzme yetkisi yoksa filtre satırı hiç kurulmaz (varsa kaldırılır); sayfalama ve başlık yine çalışır.
  const suzebilir = yetkiVarMi("liste_suz");
  if (!suzebilir) {
    if (frow) {
      frow.remove();
      frow = null;
    }
    st.values = new Array(cols).fill("");
    table.querySelectorAll("[data-tf-ctl]").forEach((c) => c.remove());
  }

  // Az satırlı tablolarda (ya da süzme yetkisi yoksa) yalnızca indirme düğmeleri gösterilir.
  if ((rows.length < MIN_ROWS || !suzebilir) && !frow) {
    if (table.hasAttribute("data-tf-page")) applyFilters(table);
    else updateCaption(table, rows.length, rows.length);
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
      ? secenekSirasi(Array.from(distinct))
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
    if (table.hasAttribute("data-tf-page")) {
      // Sayfalı tabloda liste zaten kısa; iç kaydırma çubuğu (çift kaydırma) olmaz.
      sp.style.maxHeight = "";
      sp.style.overflowY = "visible";
    } else {
      sp.style.maxHeight = SCROLL_MAX_HEIGHT;
      sp.style.overflowY = "auto";
    }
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
