// Kılavuz içeriğini (TypeScript) betiklerin okuyabileceği hale getirir.
import { build } from "esbuild";
import path from "node:path";
const K = path.dirname(import.meta.dirname);
export async function icerik(giris) {
  const r = await build({ entryPoints: [path.join(K, giris)], bundle: true, format: "esm", write: false, alias: { "@": K }, platform: "node", logLevel: "error" });
  return import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
}
