// PDF içindeki yazıyı satır satır çıkarır (PDF.js, public/vendor altında; paket listesine eklenmez).
let kitap: Promise<any> | null = null;
async function pdfjsAl() {
  const gomulu = (window as any).__PDFJS as (() => Promise<any>) | undefined; // deneme dosyası kendi kopyasını taşır
  if (gomulu) return gomulu();
  const adres = "/vendor/pdf.min.mjs", k = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ adres);
  k.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  return k;
}
export async function pdfMetni(veri: Uint8Array, enCokSayfa = 3): Promise<string> {
  const k = await (kitap ||= pdfjsAl().catch((e) => { kitap = null; throw e; }));
  const g = k.getDocument({ data: veri.slice(), useSystemFonts: true, isEvalSupported: false, verbosity: 0 }), d = await g.promise, satirlar: string[] = [];
  try {
    for (let s = 1; s <= Math.min(d.numPages, enCokSayfa); s++) {
      const l = ((await (await d.getPage(s)).getTextContent()).items as any[]).filter((x) => x.str?.trim()).map((x) => ({ m: x.str as string, x: x.transform[4] as number, y: x.transform[5] as number, g: x.width as number }));
      l.sort((a, b) => b.y - a.y || a.x - b.x);
      const satir: (typeof l)[] = [];
      l.forEach((p) => { const son = satir.at(-1); if (son && Math.abs(son[0].y - p.y) < 3) son.push(p); else satir.push([p]); });
      satir.forEach((r) => { r.sort((a, b) => a.x - b.x); let y = "", son = 0; r.forEach((p, i) => { y += (i ? (p.x - son > 8 ? "   " : p.x - son > 1 ? " " : "") : "") + p.m; son = p.x + p.g; }); satirlar.push(y); });
    }
  } finally { void g.destroy(); }
  return satirlar.join("\n");
}
