// Toplantı konuşması: servisten gelen kelimeleri satırlara çevirir, tutanak çıktılarını üretir. Tarayıcı ve sunucuda ortak, bağımlılığı yoktur.
export type Kelime = { text: string; start_ms?: number | null; end_ms?: number | null; speaker?: string | number | null };
/** b: başlangıç saniyesi, k: konuşan anahtarı ("parça-konuşan"), m: metin */
export type Satir = { b: number; k: string; m: string; karar?: boolean };
export type ToplantiKaydi = {
  id: string; toplanti_no: string; toplanti_tarihi: string; toplanti_turu?: string | null; toplanti_yeri?: string | null;
  katilanlar?: string | null; onay_alindi?: boolean; onay_zamani?: string | null; olusturan?: string | null; sure_sn?: number; durum?: string;
  satirlar: Satir[]; konusanlar: Record<string, string>; created_at?: string;
};

/** Konuşan değişince, uzun duraklamada ya da uzayan konuşmada cümle sonunda yeni satır açılır. */
export function satirlaraCevir(kelimeler: Kelime[], parca = 1, kaymaSn = 0): Satir[] {
  const out: Satir[] = [];
  let son = 0;
  for (const t of kelimeler) {
    if (!t.text || /^<(end|fin)>$/.test(t.text.trim())) continue;
    const k = `${parca}-${t.speaker ?? 1}`, bas = t.start_ms ?? son, x = out[out.length - 1];
    // Yeni satır yalnız kelime başında açılır; servis kelimeyi parçalara bölerek yollar.
    const kelimeBasi = /^\s/.test(t.text) || !x;
    const cumleSonu = !!x && /[.?!…]$/.test(x.m.trim());
    const yeni = !x || x.k !== k || (kelimeBasi && (bas - son > 2500 || (cumleSonu && x.m.length > 180)));
    if (yeni) out.push({ b: Math.round(kaymaSn + bas / 1000), k, m: t.text });
    else x.m += t.text;
    son = t.end_ms ?? bas;
  }
  return out.map((s) => ({ ...s, m: s.m.replace(/\s+/g, " ").trim() })).filter((s) => s.m);
}

export function sureYaz(sn: number) {
  const s = Math.max(0, Math.round(sn)), p = (n: number) => String(n).padStart(2, "0");
  return (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60);
}

/** Konuşanlar ilk konuştukları sıraya göre "Konuşan 1, 2…" diye adlanır. Ad yazılmışsa o kullanılır. */
export function konusanSirasi(satirlar: Satir[]): string[] {
  return [...new Set(satirlar.map((s) => s.k))];
}
export function konusanAdi(k: string, sira: string[], adlar: Record<string, string>) {
  return adlar[k]?.trim() || `Konuşan ${sira.indexOf(k) + 1}`;
}

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tarih = (t?: string | null) => (t ? String(t).slice(0, 10).split("-").reverse().join(".") : "-");
/** Kişiler "Ad Soyad-Ad Soyad" biçiminde saklanır. */
const kisi = (v?: string | null) => esc((v || "").split("-").map((x) => x.trim()).filter(Boolean).join(", ") || "-");
export type Karar = { karar_maddesi: string; sorumlu_kisi?: string | null; birim?: string | null; oncelik?: string | null; termin_tarihi?: string | null; durum?: string | null };

export function tutanakGovde(t: ToplantiKaydi, kararlar: Karar[]) {
  const sira = konusanSirasi(t.satirlar), s = (a: string, d: string) => `<tr><th style="width:26%">${a}</th><td>${d}</td></tr>`;
  return `<table>${s("Toplantı no", esc(t.toplanti_no))}${s("Tarih", tarih(t.toplanti_tarihi))}${s("Tür", esc(t.toplanti_turu || "-"))}${s("Yer", esc(t.toplanti_yeri || "-"))}${s("Katılanlar", kisi(t.katilanlar))}${s("Süre", sureYaz(t.sure_sn || 0))}</table>
<h2>Kararlar (${kararlar.length})</h2>${kararlar.length ? `<table><thead><tr><th style="width:26px">No</th><th>Karar</th><th>Sorumlu</th><th>Birim</th><th>Öncelik</th><th>Termin</th></tr></thead><tbody>${kararlar.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.karar_maddesi)}</td><td>${kisi(k.sorumlu_kisi)}</td><td>${esc(k.birim || "-")}</td><td>${esc(k.oncelik || "-")}</td><td>${tarih(k.termin_tarihi)}</td></tr>`).join("")}</tbody></table>` : "<p>Bu toplantı numarasıyla kayıtlı karar yok.</p>"}
<h2>Konuşmalar</h2><table><thead><tr><th style="width:56px">Dakika</th><th style="width:22%">Konuşan</th><th>Konuşma</th></tr></thead><tbody>${t.satirlar.map((x) => `<tr><td>${sureYaz(x.b)}</td><td>${esc(konusanAdi(x.k, sira, t.konusanlar))}</td><td>${esc(x.m)}</td></tr>`).join("")}</tbody></table>
<p class="alt">Konuşmalar ses kaydından bilgisayarla yazıya çevrilmiştir, hata içerebilir.</p>`;
}
