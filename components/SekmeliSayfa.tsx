"use client";

import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { ayniYetki, bellektekiOturum, oturumAl, sonOturum } from "@/lib/oturum";
import Sidebar from "@/components/Sidebar";
import { GomuluContext } from "@/components/GomuluContext";
import YardimBaglantisi from "@/components/YardimBaglantisi";
import { usePathname } from "next/navigation";

export type Sekme = {
  /** Adres çubuğundaki #anahtar (yalnızca harf, rakam, tire) */
  anahtar: string;
  baslik: string;
  simge: string;
  /** Sayfa bileşenini yükler: () => import("@/app/.../page") */
  yukle: () => Promise<{ default: ComponentType }>;
  /** Boşsa herkes görür. Dolu ise bu yetkilerden en az biri gerekir. */
  yetkiler?: readonly string[];
};

// Bu süreden uzun gizli kalan sekme açılınca yeniden yüklenir (60 sn).
const YENILEME_MS = 60_000;

type Props = { baslik: string; aciklama: string; sekmeler: Sekme[] };

// Mevcut sayfaları değiştirmeden sekmeler içinde gösterir. Sekmeler ilk açılışta yüklenir,
// sonra gizlenir; böylece sekme değiştirince yarım kalan girişler silinmez.
export default function SekmeliSayfa({ baslik, aciklama, sekmeler }: Props) {
  const yol = usePathname();
  const [yetkiler, setYetkiler] = useState<string[] | null>(() => bellektekiOturum()?.yetkiler ?? null);
  const [secili, setSecili] = useState("");
  const [acilmis, setAcilmis] = useState<string[]>([]);
  // Sekme uzun süre gizli kaldıysa verisi eskimiştir: geri dönünce yeniden yüklenir.
  const [surum, setSurum] = useState<Record<string, number>>({});
  const gizlenme = useRef<Record<string, number>>({});
  const seciliRef = useRef("");

  useEffect(() => {
    let iptal = false;
    const koy = (y: string[]) => { if (!iptal) setYetkiler((eski) => (ayniYetki(eski, y) ? eski : y)); };
    // Son bilinen yetkilerle hemen açılır, sunucudan gelen değerle düzeltilir.
    const bilinen = sonOturum();
    if (bilinen) koy(bilinen.yetkiler);
    oturumAl().then((s) => koy(s?.yetkiler ?? [])).catch(() => { if (!bilinen) koy([]); });
    return () => {
      iptal = true;
    };
  }, []);

  const bilesenler = useMemo(() => {
    const m: Record<string, ReturnType<typeof lazy>> = {};
    for (const s of sekmeler) m[s.anahtar] = lazy(s.yukle);
    return m;
  }, [sekmeler]);

  const sekmeIzinli = (s: Sekme) => !s.yetkiler || s.yetkiler.some((k) => yetkiler?.includes(k));
  const izinli = yetkiler ? sekmeler.filter(sekmeIzinli) : [];

  useEffect(() => {
    if (!yetkiler) return;
    const liste = sekmeler.filter(sekmeIzinli);
    if (liste.length === 0) return;
    const oku = () => {
      let h = "";
      try {
        h = decodeURIComponent(window.location.hash.replace("#", ""));
      } catch {
        h = "";
      }
      const bul = liste.find((s) => s.anahtar === h) ?? liste[0];
      const onceki = seciliRef.current;
      const simdi = Date.now();
      if (onceki && onceki !== bul.anahtar) gizlenme.current[onceki] = simdi;
      const gizliKaldi = gizlenme.current[bul.anahtar];
      // Ses kaydı sürerken ya da kaydedilmemiş satır varken sekme yenilenmez.
      if (gizliKaldi && simdi - gizliKaldi > YENILEME_MS && !(window as any).__sesKaydiSuruyor && !(window as any).__yarimGiris?.[bul.anahtar]) {
        setSurum((v) => ({ ...v, [bul.anahtar]: (v[bul.anahtar] || 0) + 1 }));
      }
      delete gizlenme.current[bul.anahtar];
      seciliRef.current = bul.anahtar;
      setSecili(bul.anahtar);
      setAcilmis((a) => (a.includes(bul.anahtar) ? a : [...a, bul.anahtar]));
    };
    oku();
    window.addEventListener("hashchange", oku);
    return () => window.removeEventListener("hashchange", oku);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yetkiler, sekmeler]);

  // Diğer sekmelerin kodu boş zamanda indirilir; tıklanınca yalnız veri beklenir.
  useEffect(() => {
    if (!yetkiler) return;
    const t = setTimeout(() => sekmeler.filter(sekmeIzinli).forEach((s) => void s.yukle().catch(() => {})), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yetkiler, sekmeler]);

  function sec(anahtar: string) {
    if (window.location.hash === "#" + anahtar) return;
    window.location.hash = anahtar;
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar />

      <div className="flex-1 min-w-0">
        <div className="md:sticky top-0 z-30 bg-white border-b border-slate-200 px-4 pt-3 text-slate-900" data-tf-skip="1" data-tf-noprint="1">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-xl font-bold">{baslik}</h1>
            {secili && <YardimBaglantisi id={`${yol.slice(1)}--${secili}`} />}
            <span className="text-sm text-slate-500">{aciklama}</span>
          </div>

          {izinli.length > 0 && (
            <div role="tablist" className="mt-2 pb-2 grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
              {izinli.map((s) => (
                <a
                  key={s.anahtar}
                  href={"#" + s.anahtar}
                  role="tab"
                  aria-selected={secili === s.anahtar}
                  onClick={(e) => {
                    // Normal tık aynı sayfada sekme değiştirir; sağ tık / Ctrl+tık yeni sekmede açar.
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    sec(s.anahtar);
                  }}
                  className={`keep-size sm:whitespace-nowrap px-2.5 py-1 text-sm rounded-md border transition ${
                    secili === s.anahtar
                      ? "border-blue-600 text-blue-700 bg-blue-50"
                      : "border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <span className="mr-1.5">{s.simge}</span>
                  {s.baslik}
                </a>
              ))}
            </div>
          )}
        </div>

        {!yetkiler && <p className="p-6 text-slate-600">Yükleniyor...</p>}

        {yetkiler && izinli.length === 0 && (
          <div className="m-6 bg-white border border-slate-200 rounded-2xl p-6 text-slate-900">
            Bu bölüm için yetkiniz bulunmuyor. Gerekirse yöneticinizden yetki isteyin.
          </div>
        )}

        <GomuluContext.Provider value={true}>
          {izinli.map(
            (s) => {
              if (!acilmis.includes(s.anahtar)) return null;
              const Bilesen = bilesenler[s.anahtar];
              return (
                <div key={s.anahtar + ":" + (surum[s.anahtar] || 0)} hidden={secili !== s.anahtar}>
                  <Suspense fallback={<p className="p-6 text-slate-600">Yükleniyor...</p>}>
                    <Bilesen />
                  </Suspense>
                </div>
              );
            },
          )}
        </GomuluContext.Provider>
      </div>
    </main>
  );
}
