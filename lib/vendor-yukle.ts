/**
 * Tarayıcıda hazır (önceden derlenmiş) kütüphaneleri ilk kullanımda yükler.
 * Dosyalar public/vendor altındadır; uygulamanın paket listesine eklenmez.
 */
const bekleyen: Record<string, Promise<unknown> | undefined> = {};

function betikYukle(src: string, genelAd: string): Promise<unknown> {
  const w = window as unknown as Record<string, unknown>;
  if (w[genelAd]) return Promise.resolve(w[genelAd]);
  if (!bekleyen[src]) {
    bekleyen[src] = new Promise((coz, red) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => (w[genelAd] ? coz(w[genelAd]) : red(new Error(genelAd + " bulunamadı")));
      s.onerror = () => {
        bekleyen[src] = undefined;
        red(new Error(src + " yüklenemedi"));
      };
      document.head.appendChild(s);
    });
  }
  return bekleyen[src] as Promise<unknown>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type JSZipSinifi = new () => any;

export async function jszipAl(): Promise<JSZipSinifi> {
  const g = globalThis as unknown as { JSZip?: JSZipSinifi };
  if (g.JSZip) return g.JSZip;
  return (await betikYukle("/vendor/jszip.min.js", "JSZip")) as JSZipSinifi;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function pptxgenAl(): Promise<new () => any> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await betikYukle("/vendor/pptxgen.bundle.js", "PptxGenJS")) as new () => any;
}
