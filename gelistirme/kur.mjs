// Programın gerçek sayfa kodunu tek bir HTML dosyasına toplar (deneme sürümü).
// Kullanım: node kur.mjs <tohum.json> <cikti.html> [--gorselsiz]
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
const B = import.meta.dirname, K = path.dirname(B), C = path.join(B, "cikti");
const [tohum, cikti, bayrak] = process.argv.slice(2);
if (!tohum || !cikti) { console.error("Kullanım: node kur.mjs <tohum.json> <cikti.html>"); process.exit(1); }
fs.mkdirSync(C, { recursive: true });
const es = { "next/navigation": "yol.ts", "next/link": "link.tsx", "next-auth/react": "auth.tsx", "@/lib/supabase": "supabase.ts", "@/lib/toplanti-ses": "toplanti-ses.tsx" };
const bul = (p) => { for (const u of ["", ".ts", ".tsx", "/index.ts"]) if (fs.existsSync(p + u) && fs.statSync(p + u).isFile()) return p + u; };
// Kılavuz görselleri tek dosyada çalışsın diye içine gömülür.
const gorseller = () => {
  const d = path.join(K, "public/kilavuz");
  if (bayrak === "--gorselsiz" || !fs.existsSync(d)) return "export const GORSELLER = {};";
  return "export const GORSELLER = " + JSON.stringify(Object.fromEntries(fs.readdirSync(d).filter((f) => f.endsWith(".webp")).map((f) => [f.slice(0, -5), "data:image/webp;base64," + fs.readFileSync(path.join(d, f)).toString("base64")])));
};
await build({
  entryPoints: [path.join(B, "ana.tsx")], bundle: true, minify: true, format: "iife", outfile: path.join(C, "ana.js"), jsx: "automatic", charset: "utf8", target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error", nodePaths: [K + "/node_modules"],
  plugins: [{ name: "es", setup(b) {
    b.onResolve({ filter: /^(@\/|next)/ }, (a) => a.path === "@/lib/kilavuz/gorseller" ? { path: "g", namespace: "gorsel" } : { path: es[a.path] ? path.join(B, "shim", es[a.path]) : bul(path.join(K, a.path.slice(2))) });
    b.onLoad({ filter: /.*/, namespace: "gorsel" }, () => ({ contents: gorseller(), loader: "js" }));
  } }],
});
fs.writeFileSync(path.join(B, "stil.gecici.css"), fs.readFileSync(K + "/app/globals.css", "utf8").replace('@import "tailwindcss";', `@import "tailwindcss" source(none);\n@source "../app";\n@source "../components";\n@source "../lib";`));
execFileSync("npx", ["@tailwindcss/cli", "-i", "stil.gecici.css", "-o", "cikti/stil.css", "--minify"], { cwd: B, stdio: "pipe" });
fs.rmSync(path.join(B, "stil.gecici.css"));
const g = (s) => s.replace(/<\/script/gi, "<\\/script"), o = (f) => fs.readFileSync(f, "utf8");
// Araçlar: yetki betiği denemede çalışmaz (sunucu yok), çıkarılır.
const gz = (b) => gzipSync(b, { level: 9 }).toString("base64"), P = path.join(K, "public");
const arac = JSON.stringify(Object.fromEntries(fs.readdirSync(P).filter((f) => f.endsWith(".html")).map((f) => ["/" + f, gz(o(path.join(P, f)).replace('<script src="/yetki-kisit.js"></script>', ""))])));
const occt = JSON.stringify({ js: gz(fs.readFileSync(P + "/vendor/occt-import-js.js")), wasm: gz(fs.readFileSync(P + "/vendor/occt-import-js.wasm")) });
const pdf = JSON.stringify({ ana: gz(fs.readFileSync(P + "/vendor/pdf.min.mjs")), isci: gz(fs.readFileSync(P + "/vendor/pdf.worker.min.mjs")) });
fs.writeFileSync(cikti, `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BARIŞ NEVRUZ ERP - Deneme</title><style>${o(C + "/stil.css")}</style></head><body class="min-h-full flex flex-col"><div id="kok">Yükleniyor...</div><script>try{var t=localStorage.getItem("erp-tema");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}window.__TOHUM=${g(o(tohum)).replace(/\u2028|\u2029/g, " ").replace(/<!--/g, "<\\u0021--")}</script><script>${g(o(K + "/public/vendor/jszip.min.js"))}</script><script>${g(o(K + "/public/vendor/pptxgen.bundle.js"))}</script><script>window.__ARAC=${arac};window.__OCCT=${occt}</script><script>window.__PDFJS=async()=>{const g=${pdf},a=async(s)=>import(URL.createObjectURL(new Blob([await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()],{type:"text/javascript"})));globalThis.pdfjsWorker=await a(g.isci);return a(g.ana)}</script><script>${g(o(C + "/ana.js"))}</script></body></html>`);
console.log(cikti, (fs.statSync(cikti).size / 1e6).toFixed(2) + " MB");
