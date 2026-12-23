import { disaAktarmaIzni } from "./yetki-istemci";
/**
 * Ana sayfa özetini PowerPoint (.pptx) olarak üretir.
 * 16:9 geniş ekran, tek yazı tipi (Calibri), başlık 28 pt, gövde en az 14 pt, grafik etiketleri 12 pt.
 * Grafikler gerçek PowerPoint grafikleridir; sağ tıklayıp "Veriyi düzenle" ile değerleri değiştirilebilir.
 */
import { pptxgenAl } from "./vendor-yukle";
import { IMZA } from "./imza";
import { kucukDilimleriBirlestir } from "../components/Grafikler";

export type SunumVeri = {
  baslik: string;
  donem: string;
  kpiGruplari: { baslik: string; satirlar: [string, string | number][] }[];
  pastalar: { baslik: string; birim: string; veri: { name: string; value: number }[] }[];
  cubuklar: { baslik: string; birim: string; veri: { name: string; value: number }[] }[];
};

const RENK = ["60A5FA", "4ADE80", "F87171", "FBBF24", "A78BFA", "22D3EE", "F472B6", "A3E635", "FB923C", "2DD4BF", "94A3B8"];
const FONT = "Calibri";
const KOYU = "0F172A";
const GRI = "475569";
const MAVI = "1C5FC4";
const sayi = (v: number) => Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const kes = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export async function sunumIndir(v: SunumVeri, dosyaAdi: string) {
  if (!disaAktarmaIzni()) return;
  const Pptx = await pptxgenAl();
  const pres = new Pptx();
  pres.layout = "LAYOUT_WIDE"; // 13,33 x 7,5 inç
  pres.author = IMZA;
  pres.company = IMZA;
  pres.title = v.baslik;
  const tarih = new Date().toLocaleDateString("tr-TR");

  pres.defineSlideMaster({
    title: "ERP",
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: 13.33, h: 0.18, fill: { color: MAVI } } },
      { line: { x: 0.5, y: 6.95, w: 12.33, h: 0, line: { color: "CBD5E1", width: 0.75 } } },
      { text: { text: `${IMZA} · ERP · ${tarih}`, options: { x: 0.5, y: 7.0, w: 8, h: 0.35, fontFace: FONT, fontSize: 11, color: GRI } } },
    ],
    slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.35, fontFace: FONT, fontSize: 11, color: GRI, align: "right" },
  });

  const baslikEkle = (s: any, t: string, alt?: string) => {
    s.addText(t, { x: 0.5, y: 0.35, w: 12.3, h: 0.7, fontFace: FONT, fontSize: 28, bold: true, color: KOYU, fit: "shrink" });
    if (alt) s.addText(alt, { x: 0.5, y: 1.0, w: 12.3, h: 0.4, fontFace: FONT, fontSize: 14, color: GRI });
  };

  // 1) Kapak
  {
    const s = pres.addSlide();
    s.background = { color: "F8FAFC" };
    s.addShape("rect", { x: 0, y: 0, w: 0.35, h: 7.5, fill: { color: MAVI } });
    s.addText(v.baslik, { x: 0.9, y: 2.3, w: 11.5, h: 1.2, fontFace: FONT, fontSize: 44, bold: true, color: KOYU, fit: "shrink" });
    s.addText(`Dönem: ${v.donem}`, { x: 0.9, y: 3.6, w: 11.5, h: 0.6, fontFace: FONT, fontSize: 24, color: GRI });
    s.addText(`Hazırlayan: ${IMZA} · ${tarih}`, { x: 0.9, y: 6.4, w: 11.5, h: 0.5, fontFace: FONT, fontSize: 16, color: GRI });
  }

  // 2) Göstergeler
  {
    const s = pres.addSlide({ masterName: "ERP" });
    baslikEkle(s, "Genel göstergeler", `Dönem: ${v.donem}`);
    const n = v.kpiGruplari.length || 1;
    const gen = (12.33 - (n - 1) * 0.3) / n;
    v.kpiGruplari.forEach((g, i) => {
      const x = 0.5 + i * (gen + 0.3);
      s.addShape("roundRect", { x, y: 1.6, w: gen, h: 5.1, fill: { color: "F1F5F9" }, line: { color: "CBD5E1", width: 1 }, rectRadius: 0.08 });
      s.addText(g.baslik, { x: x + 0.2, y: 1.7, w: gen - 0.4, h: 0.5, fontFace: FONT, fontSize: 20, bold: true, color: MAVI });
      const satir = g.satirlar.map(([k, d]) => [
        { text: k, options: { fontFace: FONT, fontSize: 14, color: KOYU } },
        { text: typeof d === "number" ? sayi(d) : String(d), options: { fontFace: FONT, fontSize: 16, bold: true, color: KOYU, align: "right" } },
      ]);
      s.addTable(satir, { x: x + 0.15, y: 2.3, w: gen - 0.3, colW: [(gen - 0.3) * 0.68, (gen - 0.3) * 0.32], rowH: 0.5, border: { type: "none" }, valign: "middle" });
    });
  }

  // 3) Pasta grafikleri: küçük dilimler "Diğer"de toplanır; solda pasta, sağda renk kodlu tam liste.
  for (const p of v.pastalar) {
    const { dilimler: veri, birlesen } = kucukDilimleriBirlestir(p.veri);
    if (!veri.length) continue;
    const toplam = veri.reduce((t, d) => t + d.value, 0);
    const s = pres.addSlide({ masterName: "ERP" });
    baslikEkle(s, p.baslik, `Toplam: ${sayi(toplam)} ${p.birim}`);
    const azDilim = false; // adlar sağdaki renk kodlu listede; dilimlerde yalnız yüzde (okunaklı)
    s.addChart(
      pres.charts.PIE,
      [{ name: p.baslik, labels: veri.map((d) => kes(d.name, 28)), values: veri.map((d) => d.value) }],
      {
        x: 0.4, y: 1.45, w: 6.6, h: 5.35,
        chartColors: veri.map((_, i) => RENK[i % RENK.length]),
        showLegend: false, showLabel: azDilim, showPercent: true, showValue: false,
        dataLabelPosition: azDilim ? "outEnd" : "bestFit", dataLabelFormatCode: "0.0%", dataLabelFontSize: 13, dataLabelFontFace: FONT,
        dataLabelColor: azDilim ? KOYU : "FFFFFF", dataLabelFontBold: true,
        showLeaderLines: azDilim, dataBorder: { pt: 1.5, color: "FFFFFF" },
      }
    );
    const goster = veri.slice(0, 13);
    const satirlar = goster.map((d, i) => [
      { text: "", options: { fill: { color: RENK[i % RENK.length] } } },
      { text: kes(d.name, 30), options: { fontFace: FONT, fontSize: 13, color: KOYU } },
      { text: `${sayi(d.value)} ${p.birim}`, options: { fontFace: FONT, fontSize: 13, bold: true, color: KOYU, align: "right" } },
      { text: `%${(d.value / toplam * 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, options: { fontFace: FONT, fontSize: 13, color: GRI, align: "right" } },
    ]);
    s.addTable(satirlar, { x: 7.2, y: 1.6, w: 5.7, colW: [0.28, 2.6, 1.5, 1.32], rowH: 0.36, border: { type: "solid", pt: 0.5, color: "E2E8F0" }, valign: "middle" });
    let ny = 1.6 + goster.length * 0.36 + 0.12;
    if (birlesen.length > 0) {
      s.addText(`Diğer içinde (${birlesen.length}): ` + birlesen.slice(0, 6).map((d) => kes(d.name, 18)).join(", ") + (birlesen.length > 6 ? " …" : ""), { x: 7.2, y: ny, w: 5.7, h: 0.6, fontFace: FONT, fontSize: 12, color: GRI, valign: "top" });
      ny += 0.6;
    }
    if (veri.length > 13) s.addText(`İlk 13 kalem gösterildi (toplam ${veri.length}).`, { x: 7.2, y: ny, w: 5.7, h: 0.35, fontFace: FONT, fontSize: 12, color: GRI });
  }

  // 4) Çubuk grafikleri
  for (const c of v.cubuklar) {
    const veri = c.veri.filter((d) => d.value > 0).slice(0, 14);
    if (!veri.length) continue;
    const s = pres.addSlide({ masterName: "ERP" });
    baslikEkle(s, c.baslik, `Birim: ${c.birim}`);
    s.addChart(pres.charts.BAR, [{ name: c.baslik, labels: veri.map((d) => kes(d.name, 30)), values: veri.map((d) => d.value) }], {
      x: 0.5, y: 1.5, w: 12.3, h: 5.3, barDir: "bar", chartColors: ["3B82F6"], showLegend: false,
      showValue: true, dataLabelFormatCode: "#,##0", dataLabelFontSize: 12, dataLabelFontFace: FONT, dataLabelColor: KOYU,
      catAxisOrientation: "maxMin", catAxisLabelFontSize: 12, catAxisLabelFontFace: FONT, catAxisLabelColor: KOYU,
      valAxisHidden: true, valGridLine: { style: "none" }, barGapWidthPct: 50,
    });
  }

  // 5) Kapanış
  {
    const s = pres.addSlide({ masterName: "ERP" });
    s.addText("Teşekkürler", { x: 0.5, y: 2.8, w: 12.3, h: 1.0, fontFace: FONT, fontSize: 40, bold: true, color: KOYU, align: "center" });
    s.addText(`${IMZA} · ${tarih}`, { x: 0.5, y: 3.9, w: 12.3, h: 0.5, fontFace: FONT, fontSize: 18, color: GRI, align: "center" });
  }

  await pres.writeFile({ fileName: dosyaAdi.endsWith(".pptx") ? dosyaAdi : dosyaAdi + ".pptx" });
}
