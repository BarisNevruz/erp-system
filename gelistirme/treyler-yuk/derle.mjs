// src altındaki parçaları tek dosyada birleştirir: public/treyler-yuk-hesabi.html
//   cd gelistirme/treyler-yuk && npm install && npm run derle
import fs from "node:fs";
import path from "node:path";
const D = import.meta.dirname;
const oku = (f) => fs.readFileSync(path.join(D, f), "utf8");
const js = (f) => oku("src/" + f).split("\n").filter((s) => !s.startsWith("if(typeof module")).join("\n");
const three = oku("node_modules/three/build/three.min.js").replaceAll("</script", "<\\/script");
const html = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Treyler Yük ve Şasi Analizi</title><style>${oku("src/style.css")}</style></head>
<body><header class="top"><h1>Treyler Yük ve Şasi Analizi</h1><nav id="tabs"></nav><button id="cikb" data-cik="ac">PDF / Word indir</button></header><div id="kpi"></div><aside id="left"></aside><main><div id="err"></div><div id="tab"></div></main><div id="toast" role="status"></div><input type="file" id="file" accept=".json" hidden>
<script>${three}</script><script>
${["engine.js", "data.js", "std.js", "draw.js", "view3d.js", "ui.js", "cikti.js", "baslat.js"].map(js).join("\n")}
</script><script src="/yetki-kisit.js"></script></body></html>
`;
fs.writeFileSync(path.join(D, "../../public/treyler-yuk-hesabi.html"), html);
console.log("public/treyler-yuk-hesabi.html", html.length);
