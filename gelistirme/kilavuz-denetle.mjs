// Kılavuz programla aynı mı? "npm run build" öncesinde kendiliğinden çalışır; uyuşmazlık varsa derleme durur, yayına çıkılamaz.
//   npm run kilavuz-denetle   denetler
//   npm run kilavuz-onayla    kılavuz güncellendikten sonra ekranların şu anki halini onaylar
// Bağımlılığı yoktur: yalnız Node ve programın kendi TypeScript paketi.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const K = path.dirname(import.meta.dirname), ts = createRequire(K + "/package.json")("typescript");
const oku = (f) => fs.readFileSync(path.join(K, f), "utf8"), var_ = (f) => fs.existsSync(path.join(K, f));
const ONAY = "lib/kilavuz/onay.json", hata = [];

function yukle(f) {
  const m = { exports: {} };
  new Function("exports", "module", "require", ts.transpileModule(oku(f), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m.exports, m, () => ({}));
  return m.exports;
}
const { SAYFALAR, GOSTERGELER } = yukle("lib/kilavuz/sayfalar.ts");
const { SENARYOLAR, YENILIKLER } = yukle("lib/kilavuz/yardim.ts");
const { GORSELLER } = yukle("lib/kilavuz/gorseller.ts");
const kimlik = new Set(SAYFALAR.map((s) => s.id));

// 1) Programdaki her sekmenin kılavuzda anlatımı var mı?
const dosya = { dashboard: "app/dashboard/page.tsx", "sistem--degisiklik-gecmisi": "app/degisiklik-gecmisi/page.tsx", "sistem--hesap": "app/sifre/page.tsx" };
for (const b of ["veri-girisi", "kayitlar", "uretim", "araclar"])
  for (const [, k, satir] of oku(`app/${b}/page.tsx`).matchAll(/anahtar:\s*"([^"]+)"([^\n]*)/g)) {
    const y = satir.match(/import\("@\/([^"]+)"\)/);
    dosya[`${b}--${k}`] = y ? y[1] + ".tsx" : null;
  }
for (const [, k] of oku("app/settings/page.tsx").matchAll(/\{ id: "([^"]+)", ad:/g)) dosya["settings--" + k] = { personeller: "app/production-workers/page.tsx", "mail-ayarlari": "app/mail-settings/page.tsx" }[k] || "app/settings/page.tsx";
for (const id of Object.keys(dosya)) if (!kimlik.has(id)) hata.push(`"${id}" sekmesinin kılavuzda anlatımı yok. lib/kilavuz/sayfalar.ts dosyasına ekleyin.`);
for (const id of kimlik) if (id !== "kullanim" && !(id in dosya)) hata.push(`Kılavuzdaki "${id}" programda yok. Kaldırılan sekmeyi kılavuzdan da çıkarın.`);

// 2) Kılavuzun içindeki bağlantılar ve görseller
const bak = (id, nerede) => kimlik.has(id) || hata.push(`${nerede}: "${id}" adlı sayfa yok.`);
SAYFALAR.forEach((s) => (s.etki || []).forEach(([id]) => bak(id, s.id + " etki")));
GOSTERGELER.forEach((g) => bak(g[3], "Gösterge " + g[1]));
SENARYOLAR.forEach((s) => s.adimlar.forEach((a) => a[2] && bak(a[2], "Senaryo " + s.id)));
YENILIKLER.forEach((y) => y[3].forEach((id) => bak(id, "Yenilik " + y[1])));
SAYFALAR.filter((s) => s.isaret).forEach((s) => (GORSELLER[s.id] && var_("public" + GORSELLER[s.id])) || hata.push(`${s.id}: ekran görüntüsü yok. gelistirme klasöründe "npm run gorsel" çalıştırın.`));

// 3) Ekrandaki yazılar, kutular veya mesajlar son onaydan beri değişti mi?
/** Sayfanın kullanıcıya görünen metinleri: Türkçe/uzun metin, JSX yazısı, etiketler. Biçim (className) sayılmaz. */
function metinler(f) {
  const out = new Set(), al = (t) => { t = t.replace(/\s+/g, " ").trim(); if (/\p{L}{2}/u.test(t)) out.add(t); };
  const gez = (n) => {
    if (ts.isImportDeclaration(n) || (ts.isJsxAttribute(n) && ["className", "style", "href", "key", "id"].includes(n.name.getText()))) return;
    if (ts.isJsxText(n)) al(n.text);
    else if ((ts.isStringLiteralLike(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) && /[ ığüşöçİĞÜŞÖÇ]|^\p{Lu}/u.test(n.text) && !/(bg|text|border|rounded|px|py)-/.test(n.text)) al(n.text);
    ts.forEachChild(n, gez);
  };
  gez(ts.createSourceFile(f, oku(f), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return [...out].sort();
}
// Ekranın yanındaki parçalar ve ortak kurallar da izlenir.
const izle = new Set(["components/Sidebar.tsx", "components/AsamaSemasi.tsx", "components/TakvimSeridi.tsx", "components/TatilCalismalari.tsx", "lib/asama.ts", "lib/uretime-al.ts", "lib/proje-siparis.ts", "lib/takvim.ts", "lib/yetki.ts", "lib/production-status.ts"].filter(var_));
for (const [id, f] of Object.entries(dosya)) {
  if (!f || id.startsWith("araclar--")) continue;
  if (!var_(f)) { hata.push(`${id}: ${f} bulunamadı.`); continue; }
  fs.readdirSync(path.join(K, path.dirname(f))).filter((x) => x.endsWith(".tsx")).forEach((x) => izle.add(path.dirname(f) + "/" + x));
}
const simdi = Object.fromEntries([...izle].sort().map((f) => [f, metinler(f).map((t) => [crypto.createHash("sha1").update(t).digest("hex").slice(0, 8), t])]));
if (process.argv.includes("--onayla")) {
  if (hata.length) { console.error("Önce bunlar düzeltilmeli:\n- " + hata.join("\n- ")); process.exit(1); }
  fs.writeFileSync(path.join(K, ONAY), JSON.stringify(Object.fromEntries(Object.entries(simdi).map(([f, l]) => [f, l.map((x) => x[0]).join(" ")])), null, 1) + "\n");
  console.log(`Kılavuz onaylandı: ${SAYFALAR.length} sayfa, ${izle.size} dosya.`);
  process.exit(0);
}
const onay = var_(ONAY) ? JSON.parse(oku(ONAY)) : {};
for (const [f, l] of Object.entries(simdi)) {
  const eski = new Set((onay[f] || "").split(" ").filter(Boolean)), yeni = l.filter((x) => !eski.has(x[0])), giden = [...eski].filter((h) => !l.some((x) => x[0] === h)).length;
  if (!yeni.length && !giden) continue;
  const ilgili = Object.entries(dosya).filter(([, d]) => d && path.dirname(d) === path.dirname(f)).map(([id]) => id).join(", ");
  hata.push(`${f} ekranı değişti (${yeni.length} yeni, ${giden} kalkan yazı)${ilgili ? ". Kılavuz sayfası: " + ilgili : ""}${yeni.slice(0, 4).map((x) => `\n    yeni: "${x[1].slice(0, 90)}"`).join("")}`);
}
if (hata.length) {
  console.error(`\nKILAVUZ GÜNCEL DEĞİL\n- ${hata.join("\n- ")}\n\nYapılacaklar: 1) lib/kilavuz/sayfalar.ts ve yardim.ts içini güncelleyin, YENILIKLER'e kayıt ekleyin. 2) gelistirme klasöründe "npm run gorsel". 3) "npm run kilavuz-onayla".\n`);
  process.exit(1);
}
console.log(`Kılavuz programla uyumlu: ${SAYFALAR.length} sayfa.`);
