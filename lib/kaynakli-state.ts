// Kaynaklı İmalat Mühendislik Paketi (public/kaynakli-imalat.html) için hesap kaydı yardımcıları.
// Program dosyasına dokunulmaz: girdiler aynı kaynaktan (same-origin) iframe belgesinden okunur
// ve geri yüklenirken programın kendi giriş/değişiklik olayları tetiklenir.

export type SavedState = {
  tab: number;
  order: string[];
  fields: Record<string, string | boolean>;
};

export type SavedOutput = {
  ozet: string;
  metin: string;
};

export const TAB_NAMES: Record<number, string> = {
  1: "Kesit & Eğilme",
  2: "Kaynak",
  3: "Treyler / Şasi",
  4: "Raporlar",
  5: "Standartlar",
};

const INPUT_ROOTS = ["t1in", "t2in", "t3in"];
const OUTPUT_ROOTS: Record<number, string> = { 1: "t1out", 2: "t2out", 3: "t3out" };
const MAX_TEXT = 60000;

type FormEl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function formElements(doc: Document): FormEl[] {
  const list: FormEl[] = [];
  INPUT_ROOTS.forEach((rootId) => {
    const root = doc.getElementById(rootId);
    if (!root) return;
    root.querySelectorAll<FormEl>("input[id], select[id], textarea[id]").forEach((el) => {
      list.push(el);
    });
  });
  return list;
}

export function activeTab(doc: Document): number {
  for (let i = 1; i <= 5; i++) {
    const b = doc.getElementById("tb" + i);
    if (b && b.classList.contains("on")) return i;
  }
  return 3;
}

export function captureState(doc: Document): SavedState {
  const fields: Record<string, string | boolean> = {};
  const order: string[] = [];
  formElements(doc).forEach((el) => {
    if (el.type === "button" || el.type === "file") return;
    order.push(el.id);
    fields[el.id] =
      el.type === "checkbox" || el.type === "radio"
        ? (el as HTMLInputElement).checked
        : el.value;
  });
  return { tab: activeTab(doc), order, fields };
}

export function captureOutput(doc: Document, tab?: number): SavedOutput {
  const t = tab ?? activeTab(doc);
  const id = OUTPUT_ROOTS[t] || OUTPUT_ROOTS[3];
  const out = doc.getElementById(id);
  if (!out) return { ozet: "", metin: "" };
  const big = out.querySelector<HTMLElement>(".big");
  const text = (out.innerText || out.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  const ozet = ((big?.innerText || text).replace(/\s+/g, " ").trim()).slice(0, 220);
  return { ozet, metin: text.slice(0, MAX_TEXT) };
}

function fire(win: Window, el: Element, type: "input" | "change") {
  el.dispatchEvent(new (win as any).Event(type, { bubbles: true }));
}

function setValue(el: FormEl, v: string | boolean) {
  if (el.type === "checkbox" || el.type === "radio") {
    (el as HTMLInputElement).checked = Boolean(v);
  } else {
    el.value = String(v);
  }
}

/**
 * Kayıtlı girdileri programa geri yükler.
 * 1) Seçim kutuları sırayla ayarlanıp değişiklik olayı gönderilir (kesit tipi, kaynak tipi gibi
 *    alt alanları yeniden çizen seçimler önce uygulanır; iki tur).
 * 2) Tüm alanlar sessizce yazılır (malzeme seçimi kimyasal değerleri sıfırlasa da kayıtlı değer kalır).
 * 3) Her sekmede tek bir olayla hesap yeniden çalıştırılır.
 */
export function restoreState(doc: Document, state: SavedState): { applied: number; missing: string[] } {
  const win = doc.defaultView as Window;
  const byId = () => {
    const m = new Map<string, FormEl>();
    formElements(doc).forEach((el) => m.set(el.id, el));
    return m;
  };

  for (let pass = 0; pass < 3; pass++) {
    const m = byId();
    state.order.forEach((id) => {
      const el = m.get(id);
      if (!el || el.tagName !== "SELECT") return;
      if (el.value === String(state.fields[id])) return;
      setValue(el, state.fields[id]);
      fire(win, el, "change");
    });
  }

  let m = byId();
  // Kayıttan sonra programa eklenen alanlar: önceki hesaptan kalan değer yerine varsayılana döner.
  m.forEach((el, id) => {
    if (id in state.fields || el.type === "button" || el.type === "file") return;
    if (el.tagName === "SELECT") {
      const opts = Array.from((el as HTMLSelectElement).options);
      el.value = (opts.find((o) => o.defaultSelected) ?? opts[0])?.value ?? "";
    } else if (el.type !== "checkbox" && el.type !== "radio") {
      el.value = (el as HTMLInputElement).defaultValue;
    }
  });
  const missing: string[] = [];
  let applied = 0;
  state.order.forEach((id) => {
    const el = m.get(id);
    if (!el) {
      missing.push(id);
      return;
    }
    setValue(el, state.fields[id]);
    applied++;
  });

  m = byId();
  INPUT_ROOTS.forEach((rootId) => {
    const root = doc.getElementById(rootId);
    const target = root?.querySelector<FormEl>('input[id]:not(#t_mat):not(#w_mat):not(#w_type)');
    if (target) fire(win, target, "input");
  });

  const showTab = (win as any).showTab;
  if (typeof showTab === "function") showTab(state.tab);

  return { applied, missing };
}
