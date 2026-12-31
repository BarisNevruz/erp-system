// Bütün açılır listelere arama kutusu ekler. Sayfalardaki <select> değişmez; tıklanınca tarayıcının listesi yerine aramalı liste açılır.
// Araçlar'daki programlarda da (iframe) çalışsın diye React kullanmaz.
const EN_AZ = 8; // bundan kısa listede arama gerekmez
const sade = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const CSS = `
.as-kutu{position:fixed;z-index:2147483000;display:flex;flex-direction:column;background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.28);padding:8px;font:14px/1.35 Arial,sans-serif;box-sizing:border-box}
.as-kutu input{all:unset;box-sizing:border-box;width:100%;border:1px solid #64748b;border-radius:8px;padding:9px 11px;font-size:16px;background:#fff;color:#0f172a;margin-bottom:6px;flex:none}
.as-kutu input:focus{border-color:#2563eb;box-shadow:0 0 0 2px #93c5fd}
.as-liste{overflow-y:auto;overscroll-behavior:contain;min-height:0}
.as-sec{padding:8px 10px;border-radius:7px;cursor:pointer;overflow-wrap:anywhere}
.as-sec.as-ustu{background:#dbeafe}.as-sec[aria-selected=true]{font-weight:700}.as-sec[aria-selected=true]::before{content:"✓ "}
.as-grup{padding:8px 10px 3px;font-weight:700;color:#475569;font-size:12px}.as-bos{padding:12px 10px;color:#475569}
.as-koyu.as-kutu{background:#1e293b;color:#f1f5f9;border-color:#64748b}.as-koyu.as-kutu input{background:#0f172a;color:#f1f5f9}.as-koyu .as-sec.as-ustu{background:#334155}.as-koyu .as-grup,.as-koyu .as-bos{color:#cbd5e1}`;

export function aramaliSecimKur(d: Document) {
  const w = d.defaultView as (Window & typeof globalThis) | null;
  if (!w || (d as any).__aramaliSecim) return;
  (d as any).__aramaliSecim = true;
  let kapat: (() => void) | null = null;
  const uygun = (t: EventTarget | null): HTMLSelectElement | null => {
    const s = (t as Element | null)?.closest?.("select") as HTMLSelectElement | null;
    return s && !s.disabled && !s.multiple && s.size <= 1 && s.options.length >= EN_AZ ? s : null;
  };

  function ac(s: HTMLSelectElement, ilk = "") {
    kapat?.();
    if (!d.getElementById("as-stil")) { const st = d.createElement("style"); st.id = "as-stil"; st.textContent = CSS; d.head.appendChild(st); }
    let koyu = false; try { koyu = w!.localStorage.getItem("erp-tema") === "dark"; } catch { /* tema okunamadı */ }
    const kutu = d.createElement("div"), giris = d.createElement("input"), liste = d.createElement("div");
    kutu.className = "as-kutu" + (koyu ? " as-koyu" : ""); kutu.setAttribute("data-tf-skip", "1");
    giris.type = "text"; giris.placeholder = "Yazıp arayın…"; giris.autocomplete = "off"; giris.value = ilk;
    giris.setAttribute("role", "combobox"); giris.setAttribute("aria-expanded", "true"); giris.setAttribute("aria-label", "Listede ara"); giris.setAttribute("aria-controls", "as-liste");
    liste.className = "as-liste"; liste.id = "as-liste"; liste.setAttribute("role", "listbox");
    kutu.append(giris, liste); d.body.appendChild(kutu);
    let satir: { el: HTMLElement; i: number }[] = [], ustu = 0;

    const isaretle = (n: number, kaydir = true) => {
      satir[ustu]?.el.classList.remove("as-ustu"); ustu = Math.max(0, Math.min(satir.length - 1, n));
      const x = satir[ustu]; if (!x) return giris.removeAttribute("aria-activedescendant");
      x.el.classList.add("as-ustu"); giris.setAttribute("aria-activedescendant", x.el.id); if (kaydir) x.el.scrollIntoView({ block: "nearest" });
    };
    const sec = (i: number) => {
      const degisti = s.selectedIndex !== i; son();
      if (!degisti) return;
      s.selectedIndex = i;
      s.dispatchEvent(new w!.Event("input", { bubbles: true })); s.dispatchEvent(new w!.Event("change", { bubbles: true }));
    };
    const ciz = () => {
      const kel = sade(giris.value).split(/\s+/).filter(Boolean); liste.textContent = ""; satir = []; ustu = 0; let grup: Element | null = null;
      Array.from(s.options).forEach((o, i) => {
        if (o.hidden || o.disabled) return;
        const g = o.parentElement?.tagName === "OPTGROUP" ? o.parentElement : null, m = o.text.trim() || "(boş)", a = sade(m + " " + (g?.getAttribute("label") || ""));
        if (!kel.every((k) => a.includes(k))) return;
        if (g && g !== grup) { const b = d.createElement("div"); b.className = "as-grup"; b.textContent = g.getAttribute("label") || ""; liste.appendChild(b); }
        grup = g;
        const el = d.createElement("div"); el.className = "as-sec"; el.id = "as-" + i; el.textContent = m; el.setAttribute("role", "option"); el.setAttribute("aria-selected", String(i === s.selectedIndex));
        const n = satir.length; el.onmousemove = () => { if (ustu !== n) isaretle(n, false); }; el.onclick = () => sec(i);
        liste.appendChild(el); satir.push({ el, i });
      });
      if (!satir.length) { const b = d.createElement("div"); b.className = "as-bos"; b.textContent = "Aramaya uyan seçenek yok."; liste.appendChild(b); }
      // Arama yokken seçili olan görünür; arama varken ilk sonuç (boş "seçiniz" satırı uymadığı için zaten elenir).
      isaretle(kel.length ? 0 : satir.findIndex((x) => x.i === s.selectedIndex));
    };
    const yer = () => {
      if (!s.isConnected) return son();
      const r = s.getBoundingClientRect(), vw = w!.innerWidth, vh = w!.visualViewport?.height || w!.innerHeight;
      if (r.bottom < 0 || r.top > vh) return son();
      const en = Math.min(vw - 16, Math.max(r.width, 300)), alt = vh - r.bottom - 12, ust = r.top - 12, asagi = alt >= 260 || alt >= ust;
      kutu.style.width = en + "px"; kutu.style.left = Math.max(8, Math.min(r.left, vw - en - 8)) + "px"; kutu.style.maxHeight = Math.max(160, Math.min(420, asagi ? alt : ust)) + "px";
      if (asagi) { kutu.style.top = r.bottom + 4 + "px"; kutu.style.bottom = "auto"; } else { kutu.style.top = "auto"; kutu.style.bottom = w!.innerHeight - r.top + 4 + "px"; }
    };
    const disari = (e: Event) => { if (!kutu.contains(e.target as Node)) son(false); };
    const kaydi = (e: Event) => { if (!kutu.contains(e.target as Node)) yer(); };
    function son(odak = true) {
      kapat = null; kutu.remove(); d.removeEventListener("pointerdown", disari, true); d.removeEventListener("scroll", kaydi, true); w!.removeEventListener("resize", yer); w!.visualViewport?.removeEventListener("resize", yer);
      if (odak && s.isConnected) s.focus({ preventScroll: true });
    }
    kapat = () => son(false);
    giris.oninput = ciz;
    giris.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "ArrowDown") { e.preventDefault(); isaretle(ustu + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); isaretle(ustu - 1); }
      else if (e.key === "Enter") { e.preventDefault(); if (satir[ustu]) sec(satir[ustu].i); } else if (e.key === "Escape") { e.preventDefault(); son(); } else if (e.key === "Tab") son();
    };
    d.addEventListener("pointerdown", disari, true); d.addEventListener("scroll", kaydi, true); w!.addEventListener("resize", yer); w!.visualViewport?.addEventListener("resize", yer);
    ciz(); yer(); giris.focus({ preventScroll: true }); giris.setSelectionRange(ilk.length, ilk.length); isaretle(ustu);
  }

  // Kapanışı pointerdown yapar; aynı listeye ikinci kez basılınca yeniden açılmasın.
  let acikti: HTMLSelectElement | null = null, son_: HTMLSelectElement | null = null, dokunma: { x: number; y: number } | null = null;
  d.addEventListener("pointerdown", (e) => { acikti = kapat ? son_ : null; }, true);
  w.addEventListener("pointerdown", () => { acikti = kapat ? son_ : null; }, true);
  const tikla = (e: Event) => { const s = uygun(e.target); if (!s) return; e.preventDefault(); if (acikti === s) { acikti = null; return; } son_ = s; ac(s); };
  d.addEventListener("mousedown", (e) => { if (e.button === 0) tikla(e); }, true);
  d.addEventListener("touchstart", (e) => { dokunma = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { capture: true, passive: true });
  d.addEventListener("touchend", (e) => { const t = e.changedTouches[0]; if (dokunma && Math.hypot(t.clientX - dokunma.x, t.clientY - dokunma.y) < 10) tikla(e); }, { capture: true, passive: false });
  d.addEventListener("keydown", (e) => {
    const s = uygun(e.target); if (!s || e.ctrlKey || e.metaKey) return;
    const harf = e.key.length === 1 && e.key !== " " && !e.altKey ? e.key : "";
    if (!harf && ![" ", "Enter", "ArrowDown", "ArrowUp", "F4"].includes(e.key)) return;
    e.preventDefault(); son_ = s; ac(s, harf);
  }, true);
}
