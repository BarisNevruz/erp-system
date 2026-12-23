/**
 * Biçimli ve grafikli .xlsx yazıcı.
 * Başlıklar renkli, ilk iki satır sabit, süzgeç açık; grafikler hücre aralıklarına bağlıdır,
 * yani tablodaki bir değer değişince grafik de değişir.
 */
import { jszipAl } from "./vendor-yukle";
import { IMZA } from "./imza";

export type SatirVeri = Record<string, string | number | null | undefined>;
export type GrafikTanimi = {
  tur: "pasta" | "cubuk";
  baslik: string;
  /** Kategori (isim) sütununun başlığı */
  kategori: string;
  /** Değer sütununun başlığı */
  deger: string;
  /** Grafiğe girecek satır sayısı (baştan); verilmezse hepsi. Örn. TOPLAM satırını dışarıda bırakmak için. */
  satir?: number;
};
export type SayfaTanimi = { name: string; rows: SatirVeri[]; grafikler?: GrafikTanimi[] };

const RENK = ["60a5fa", "4ade80", "f87171", "fbbf24", "a78bfa", "22d3ee", "f472b6", "a3e635", "fb923c", "2dd4bf", "94a3b8"];

const xe = (v: unknown) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function kolHarf(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function sayfaAdi(ad: string, kullanilan: Set<string>) {
  let n = ad.replace(/[\[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Sayfa";
  const taban = n;
  let i = 2;
  while (kullanilan.has(n.toLocaleLowerCase("tr-TR"))) n = taban.slice(0, 28) + " " + i++;
  kullanilan.add(n.toLocaleLowerCase("tr-TR"));
  return n;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
<fonts count="4">
<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="9"/><color rgb="FF6B7280"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1C5FC4"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const NS_C = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

function metinStili(boyut: number, kalin = false, renk?: string) {
  return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${boyut}" b="${kalin ? 1 : 0}">${renk ? `<a:solidFill><a:srgbClr val="${renk}"/></a:solidFill>` : ""}</a:defRPr></a:pPr><a:endParaRPr lang="tr-TR"/></a:p></c:txPr>`;
}

function grafikXml(g: GrafikTanimi, ad: string, kat: string[], val: number[], katKol: string, valKol: string, ilk: number, serAdi: string, serHucre: string) {
  const q = "'" + ad.replace(/'/g, "''") + "'";
  const son = ilk + kat.length - 1;
  const katF = `${q}!$${katKol}$${ilk}:$${katKol}$${son}`;
  const valF = `${q}!$${valKol}$${ilk}:$${valKol}$${son}`;
  const katCache = `<c:strCache><c:ptCount val="${kat.length}"/>${kat.map((k, i) => `<c:pt idx="${i}"><c:v>${xe(k)}</c:v></c:pt>`).join("")}</c:strCache>`;
  const valCache = `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${val.length}"/>${val.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join("")}</c:numCache>`;
  const baslik = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="tr-TR" sz="1400" b="1"/><a:t>${xe(g.baslik)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`;
  const tx = `<c:tx><c:strRef><c:f>${q}!${serHucre}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xe(serAdi)}</c:v></c:pt></c:strCache></c:strRef></c:tx>`;
  const cat = `<c:cat><c:strRef><c:f>${katF}</c:f>${katCache}</c:strRef></c:cat>`;
  const vl = `<c:val><c:numRef><c:f>${valF}</c:f>${valCache}</c:numRef></c:val>`;
  let govde: string;
  if (g.tur === "pasta") {
    const noktalar = kat
      .map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${RENK[i % RENK.length]}"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`)
      .join("");
    govde = `<c:pieChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/>${tx}${noktalar}
<c:dLbls><c:numFmt formatCode="0.00%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${metinStili(1000, true)}<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="1"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:separator>  </c:separator><c:showLeaderLines val="1"/></c:dLbls>
${cat}${vl}</c:ser><c:firstSliceAng val="0"/></c:pieChart>`;
  } else {
    govde = `<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>${tx}<c:spPr><a:solidFill><a:srgbClr val="3B82F6"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>
<c:dLbls><c:numFmt formatCode="General" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${metinStili(1000, true)}<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>
${cat}${vl}</c:ser><c:gapWidth val="60"/><c:axId val="111111111"/><c:axId val="222222222"/></c:barChart>
<c:catAx><c:axId val="111111111"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${metinStili(1000)}<c:crossAx val="222222222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
<c:valAx><c:axId val="222222222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="1"/><c:axPos val="t"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="111111111"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace ${NS_C}><c:roundedCorners val="0"/><c:chart>${baslik}<c:plotArea><c:layout/>${govde}</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>
<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D1D5DB"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
}

function cizimXml(adet: number, kol: number, baslangicSatir: number) {
  let h = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">`;
  for (let i = 0; i < adet; i++) {
    const r0 = baslangicSatir + i * 22;
    h += `<xdr:twoCellAnchor><xdr:from><xdr:col>${kol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${kol + 11}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r0 + 20}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Grafik ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  }
  return h + "</xdr:wsDr>";
}

/** .xlsx dosyasını bayt dizisi olarak üretir. */
export async function xlsxUret(sayfalar: SayfaTanimi[]): Promise<Blob> {
  const JSZip = await jszipAl();
  const zip = new JSZip();
  const kullanilan = new Set<string>();
  const adlar: string[] = [];
  const kokRel: string[] = [];
  let grafikNo = 0;
  let cizimNo = 0;
  const icerikEk: string[] = [];
  const filtreAdlari: string[] = [];

  sayfalar.forEach((s, si) => {
    const ad = sayfaAdi(s.name, kullanilan);
    adlar.push(ad);
    const veri = s.rows.length ? s.rows : [{ Bilgi: "Kayıt yok" } as SatirVeri];
    const baslik = Object.keys(veri[0]);
    const sonKol = kolHarf(baslik.length - 1);
    const genis = baslik.map((h) => {
      const m = veri.reduce((t, r) => Math.max(t, String(r[h] ?? "").length), h.length);
      return Math.min(Math.max(m + 3, 10), 60);
    });
    let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"${si === 0 ? ' tabSelected="1"' : ""}><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/><cols>${genis.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>`;
    xml += `<row r="1"><c r="A1" s="5" t="inlineStr"><is><t>${xe(IMZA)}</t></is></c></row>`;
    xml += `<row r="2" ht="22" customHeight="1">${baslik.map((h, i) => `<c r="${kolHarf(i)}2" s="1" t="inlineStr"><is><t>${xe(h)}</t></is></c>`).join("")}</row>`;
    veri.forEach((r, ri) => {
      const n = ri + 3;
      xml += `<row r="${n}">`;
      baslik.forEach((h, ci) => {
        const v = r[h];
        const ref = kolHarf(ci) + n;
        if (v === null || v === undefined || v === "") xml += `<c r="${ref}" s="2"/>`;
        else if (typeof v === "number" && isFinite(v)) xml += `<c r="${ref}" s="${Number.isInteger(v) ? 3 : 4}"><v>${v}</v></c>`;
        else xml += `<c r="${ref}" s="2" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
      });
      xml += "</row>";
    });
    xml += `</sheetData><autoFilter ref="A2:${sonKol}${veri.length + 2}"/>`;
    filtreAdlari.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${si}" hidden="1">'${ad.replace(/'/g, "''")}'!$A$2:$${sonKol}$${veri.length + 2}</definedName>`);
    xml += `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/>`;

    const gr = (s.grafikler || []).filter((g) => baslik.includes(g.kategori) && baslik.includes(g.deger));
    if (gr.length && s.rows.length) {
      cizimNo++;
      const cizimRel: string[] = [];
      gr.forEach((g, gi) => {
        grafikNo++;
        const adet = Math.min(g.satir ?? s.rows.length, s.rows.length);
        const kat = s.rows.slice(0, adet).map((r) => String(r[g.kategori] ?? ""));
        const val = s.rows.slice(0, adet).map((r) => Number(r[g.deger]) || 0);
        const kk = kolHarf(baslik.indexOf(g.kategori));
        const vk = kolHarf(baslik.indexOf(g.deger));
        zip.file(`xl/charts/chart${grafikNo}.xml`, grafikXml(g, ad, kat, val, kk, vk, 3, g.deger, `$${vk}$2`));
        icerikEk.push(`<Override PartName="/xl/charts/chart${grafikNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
        cizimRel.push(`<Relationship Id="rId${gi + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${grafikNo}.xml"/>`);
      });
      zip.file(`xl/drawings/drawing${cizimNo}.xml`, cizimXml(gr.length, baslik.length + 1, 1));
      zip.file(`xl/drawings/_rels/drawing${cizimNo}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${cizimRel.join("")}</Relationships>`);
      zip.file(`xl/worksheets/_rels/sheet${si + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${cizimNo}.xml"/></Relationships>`);
      icerikEk.push(`<Override PartName="/xl/drawings/drawing${cizimNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
      xml += `<drawing r:id="rId1"/>`;
    }
    xml += "</worksheet>";
    zip.file(`xl/worksheets/sheet${si + 1}.xml`, xml);
    kokRel.push(`<Relationship Id="rId${si + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${si + 1}.xml"/>`);
  });

  const n = sayfalar.length;
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${adlar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${icerikEk.join("")}</Types>`
  );
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  zip.file("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>${xe(IMZA)}</dc:creator><cp:lastModifiedBy>${xe(IMZA)}</cp:lastModifiedBy></cp:coreProperties>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${adlar.map((a, i) => `<sheet name="${xe(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${filtreAdlari.join("")}</definedNames></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${kokRel.join("")}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", STYLES);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
}

export function blobIndir(blob: Blob, dosyaAdi: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
