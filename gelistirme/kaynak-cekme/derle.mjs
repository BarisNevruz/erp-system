import { build } from "esbuild"; import fs from "node:fs";
const r = await build({ entryPoints: ["src/uygulama.js"], bundle: true, minify: true, format: "iife", write: false, charset: "utf8", target: "es2022", logLevel: "warning" });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
fs.mkdirSync("cikti", { recursive: true }); fs.writeFileSync("cikti/kaynak-cekme.html", fs.readFileSync("src/sayfa.html", "utf8").replace("/*KOD*/", () => js)); fs.copyFileSync("cikti/kaynak-cekme.html", "../../public/kaynak-cekme.html"); console.log((fs.statSync("cikti/kaynak-cekme.html").size / 1e6).toFixed(2), "MB");
