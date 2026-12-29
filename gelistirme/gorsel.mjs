// Kılavuzdaki numaralı ekran görüntülerini uydurma veriyle yeniden çeker.
// Kullanım: npm run gorsel [-- sayfa-id ...]   Bir işaretin yeri ekranda bulunamazsa hata verir.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { icerik } from "./icerik.mjs";
const B = import.meta.dirname, K = path.dirname(B), H = path.join(K, "public/kilavuz"), sec = process.argv.slice(2);
fs.mkdirSync(H, { recursive: true });
execFileSync("node", ["ornek-tohum.mjs"], { cwd: B, stdio: "inherit" });
execFileSync("node", ["kur.mjs", "cikti/ornek-tohum.json", "cikti/ornek.html", "--gorselsiz"], { cwd: B, stdio: "inherit" });
const { SAYFALAR } = await icerik("lib/kilavuz/sayfalar.ts");
const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--lang=tr-TR"], env: { ...process.env, LANG: "tr_TR.UTF-8", LANGUAGE: "tr" } });
const p = await (await b.newContext({ viewport: { width: 1240, height: 1700 }, locale: "tr-TR", timezoneId: "Europe/Istanbul" })).newPage();
await p.clock.install({ time: new Date("2026-12-29T10:00:00+03:00") });
p.on("dialog", (d) => d.accept());
await p.goto("file://" + B + "/cikti/ornek.html");
const cdp = await p.context().newCDPSession(p);
let hata = 0;
/** İşlem düğmeleri kaydırılan tablonun sağında kalan sayfalar */
const KAYDIR = new Set(["kayitlar--musteri-siparisleri"]);
{
  const { ORNEK_EXCEL } = await icerik("lib/kilavuz/yardim.ts");
  const X = createRequire(K + "/package.json")("xlsx");
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(ORNEK_EXCEL), "İmalat Takip");
  X.writeFile(wb, B + "/cikti/ornek-imalat-takip.xlsx");
}
/** Görüntü çekilmeden önce doldurulacak kutular: [seçici, değer | sıra | "tik"] */
const HAZIRLIK = {
  "veri-girisi--musteri-siparisi": [["[placeholder^='İş Emri No']", "STR269100"], ["[placeholder^='Başlangıç İmalat']", "26970"], ["[placeholder='Adet']", "3"]],
  "veri-girisi--proje-siparisi": [["#ps-siparis", 1]],
  "veri-girisi--toplanti-karari": [["[placeholder^='Toplantı kararını']", "Örnek karar metni"]],
  "veri-girisi--toplanti-kaydi": [["text=/^Aç$/", "tik"]],
  "veri-girisi--excel-aktarimi": [["input[type=file]", "dosya"]],
  "veri-girisi--uretim-ilerlemesi": [["section select", 4]],
  "veri-girisi--uretim-asamalari": [["section select", 4]],
};
for (const s of SAYFALAR) {
  if (!s.isaret || (sec.length && !sec.includes(s.id))) continue;
  const [yol, sekme = ""] = s.yol.split("#");
  await p.evaluate(([y, h]) => { sessionStorage.setItem("erp-deneme-yol", y); location.hash = h; }, [yol, sekme]);
  await p.reload();
  await p.clock.runFor(2500);
  await p.waitForTimeout(500);
  // Formların dolu hali anlatımı kolaylaştırır.
  for (const [w, v] of HAZIRLIK[s.id] || []) { const l = p.locator(w).first(); if (v === "dosya") await l.setInputFiles(B + "/cikti/ornek-imalat-takip.xlsx"); else (await l.evaluate((e) => e.tagName)) === "SELECT" ? await l.selectOption({ index: v }) : v === "tik" ? await l.click() : await l.fill(v); await p.clock.runFor(500); await p.waitForTimeout(150); }
  await p.addStyleTag({ content: "#deneme-serit,#deneme-ses{display:none!important}" });
  // Geniş tablolarda sağdaki düğmeler sığana kadar pencere genişletilir.
  let kutu = [], W = 0;
  for (W of [1240, 1500, 1800, 2100, 2400]) {
    await p.setViewportSize({ width: W, height: 1700 });
    await p.clock.runFor(1000);
    await p.waitForTimeout(250);
    kutu = [];
    if (KAYDIR.has(s.id)) await p.locator(s.isaret.at(-1)[0]).first().evaluate((e) => e.scrollIntoView({ block: "nearest", inline: "end" }));
    for (const [i, [w]] of s.isaret.entries()) {
      const l = p.locator(w).filter({ visible: true }).first();
      const r = (await l.count()) ? await l.boundingBox() : null;
      if (r) kutu.push({ ...r, n: i + 1, tablo: r.height > 150 });
    }
    if (KAYDIR.has(s.id) || kutu.every((k) => k.tablo || k.x + k.width < W)) break;
  }
  s.isaret.forEach(([w], i) => { if (!kutu.some((k) => k.n === i + 1)) { console.error(`✗ ${s.id} işaret ${i + 1} bulunamadı: ${w}`); hata++; } });
  kutu.forEach((k) => { if (k.x < 200) { k.width -= 200 - k.x; k.x = 200; } });
  kutu.forEach((k) => (k.width = Math.min(k.width, W - k.x - 14)));
  await p.evaluate((l) => {
    document.querySelectorAll("[data-isaret]").forEach((e) => e.remove());
    for (const k of l) {
      const d = document.createElement("div"); d.dataset.isaret = "1";
      const h = Math.min(k.height, 260);
      d.style.cssText = `position:absolute;z-index:99999;left:${k.x + scrollX - 4}px;top:${k.y + scrollY - 4}px;width:${k.width + 8}px;height:${h + 8}px;border:3px solid #dc2626;border-radius:8px;pointer-events:none`;
      const s = document.createElement("div"); s.textContent = k.n;
      s.style.cssText = `position:absolute;left:-24px;top:-16px;width:28px;height:28px;border-radius:50%;background:#dc2626;color:#fff;font:700 16px/28px Arial;text-align:center;border:2px solid #fff;box-sizing:content-box`;
      d.append(s); document.body.append(d);
    }
  }, kutu);
  const alt = Math.min(1700, Math.max(560, ...kutu.map((k) => k.y + Math.min(k.height, 260) + 40)));
  if (kutu.some((k) => k.y > 1660)) { console.error(`✗ ${s.id} işaret ekranın çok altında`); hata++; }
  const { data } = await cdp.send("Page.captureScreenshot", { format: "webp", quality: 72, clip: { x: 0, y: 0, width: W, height: alt, scale: 1 } });
  fs.writeFileSync(path.join(H, s.id + ".webp"), Buffer.from(data, "base64"));
  console.log("✓", s.id, W, Math.round(alt));
  await p.setViewportSize({ width: 1240, height: 1700 });
}
await b.close();
const gecerli = new Set(SAYFALAR.filter((s) => s.isaret).map((s) => s.id));
const l = fs.readdirSync(H).filter((f) => { const v = gecerli.has(f.slice(0, -5)); if (!v) fs.rmSync(path.join(H, f)); return v; }).sort();
fs.writeFileSync(path.join(K, "lib/kilavuz/gorseller.ts"), "// Bu dosyayı gelistirme/gorsel.mjs yazar, elle değiştirmeyin.\nexport const GORSELLER: Record<string, string> = {\n" + l.map((f) => `  "${f.slice(0, -5)}": "/kilavuz/${f}",`).join("\n") + "\n};\n");
if (hata) { console.error(hata + " işaret yerinde değil. lib/kilavuz/sayfalar.ts içindeki seçiciyi düzeltin."); process.exit(1); }
