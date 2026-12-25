"use client";

import { useEffect, useRef, useState } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { supabase } from "@/lib/supabase";
import { imzaEkle } from "@/lib/imza";
import {
  TAB_NAMES,
  activeTab,
  captureOutput,
  captureState,
  restoreState,
  type SavedState,
} from "@/lib/kaynakli-state";

type Kayit = {
  id: string;
  created_at: string;
  baslik: string;
  sekme: number | null;
  kaydeden: string | null;
  girdiler: SavedState;
  ozet: string | null;
  sonuc_metin: string | null;
};

function tarihYaz(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

function Icerik() {
  const { data: session } = useSession();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [hazir, setHazir] = useState(false);
  const [baslik, setBaslik] = useState("");
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const [listeAcik, setListeAcik] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [acilan, setAcilan] = useState<Kayit | null>(null);

  useEffect(() => {
    void listele();
  }, []);

  async function listele() {
    const { data, error } = await supabase
      .from("kaynakli_hesaplar")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) {
      setHata("Kayıtlı hesaplar okunamadı: " + error.message);
      return;
    }
    setKayitlar((data || []) as Kayit[]);
  }

  function belge(): Document | null {
    try {
      return frameRef.current?.contentDocument || null;
    } catch {
      return null;
    }
  }

  async function kaydet() {
    setMesaj("");
    setHata("");
    const doc = belge();
    if (!doc || !hazir) {
      setHata("Program henüz yüklenmedi, birkaç saniye sonra tekrar deneyin.");
      return;
    }
    setMesgul(true);
    const tab = activeTab(doc);
    const state = captureState(doc);
    const out = captureOutput(doc, tab);
    const simdi = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
    const ad = baslik.trim() || `${TAB_NAMES[tab] || "Hesap"} – ${simdi}`;

    const { error } = await supabase.from("kaynakli_hesaplar").insert({
      baslik: ad,
      sekme: tab,
      kaydeden: session?.user?.email || null,
      girdiler: state,
      ozet: out.ozet,
      sonuc_metin: out.metin,
    });
    setMesgul(false);
    if (error) {
      setHata("Hesap kaydedilemedi: " + error.message);
      return;
    }
    setBaslik("");
    setMesaj(`Kaydedildi: ${ad}`);
    await listele();
  }

  function ac(k: Kayit) {
    setMesaj("");
    setHata("");
    const doc = belge();
    if (!doc || !hazir) {
      setHata("Program henüz yüklenmedi.");
      return;
    }
    try {
      const r = restoreState(doc, k.girdiler);
      setAcilan(k);
      setMesaj(
        `Açıldı: ${k.baslik}` +
          (r.missing.length ? ` (${r.missing.length} alan bulunamadı)` : "")
      );
    } catch (e: any) {
      setHata("Kayıt açılamadı: " + (e?.message || e));
    }
  }

  async function sil(k: Kayit) {
    if (!confirm(`"${k.baslik}" kaydını silmek istiyor musunuz? Bu işlem geri alınamaz.`)) return;
    const { error } = await supabase.from("kaynakli_hesaplar").delete().eq("id", k.id);
    if (error) {
      setHata("Silinemedi: " + error.message);
      return;
    }
    if (acilan?.id === k.id) setAcilan(null);
    await listele();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h1 className="text-base font-bold text-slate-900 mr-2">
          Kaynaklı İmalat Mühendislik Paketi
        </h1>
        <input
          value={baslik}
          onChange={(e) => setBaslik(e.target.value)}
          placeholder="Kayıt adı (boşsa otomatik: sekme + tarih)"
          className="border border-slate-300 rounded-md px-2 py-1 text-sm text-slate-900 w-72"
          maxLength={120}
        />
        <button data-yaz="veri_yaz"
          type="button"
          onClick={kaydet}
          disabled={!hazir || mesgul}
          className="bg-green-100 hover:bg-green-200 text-green-900 border border-green-200 rounded-md px-3 py-1 text-sm font-semibold disabled:opacity-50"
        >
          {mesgul ? "Kaydediliyor..." : "Hesabı Kaydet"}
        </button>
        <button
          type="button"
          onClick={() => setListeAcik(!listeAcik)}
          aria-expanded={listeAcik}
          className="bg-blue-100 hover:bg-blue-200 text-blue-900 border border-blue-200 rounded-md px-3 py-1 text-sm font-semibold"
        >
          {listeAcik ? "▾" : "▸"} Kayıtlı Hesaplar ({kayitlar.length})
        </button>
        <a
          href="/kaynakli-imalat.html"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-xs font-semibold text-blue-700 hover:underline"
        >
          Yeni sekmede aç ↗
        </a>
      </div>

      {(mesaj || hata) && (
        <p className={`px-1 text-sm ${hata ? "text-red-600" : "text-green-700"}`}>
          {hata || mesaj}
        </p>
      )}

      {listeAcik && (
        <div className="bg-white rounded-lg border border-slate-200 overflow-auto max-h-[38vh]" data-tf-skip="1">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700 sticky top-0">
              <tr>
                <th className="px-2 py-1.5 text-left">Tarih</th>
                <th className="px-2 py-1.5 text-left">Kayıt adı</th>
                <th className="px-2 py-1.5 text-left">Sekme</th>
                <th className="px-2 py-1.5 text-left">Sonuç özeti</th>
                <th className="px-2 py-1.5 text-left">Kaydeden</th>
                <th className="px-2 py-1.5 text-left">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {kayitlar.map((k) => (
                <tr key={k.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-2 py-1 whitespace-nowrap text-slate-800">{tarihYaz(k.created_at)}</td>
                  <td className="px-2 py-1 font-semibold text-slate-900">{k.baslik}</td>
                  <td className="px-2 py-1 whitespace-nowrap text-slate-800">
                    {k.sekme ? TAB_NAMES[k.sekme] || k.sekme : "-"}
                  </td>
                  <td className="px-2 py-1 text-slate-700 max-w-[360px] truncate" title={k.ozet || ""}>
                    {k.ozet || "-"}
                  </td>
                  <td className="px-2 py-1 text-slate-700">{k.kaydeden || "-"}</td>
                  <td className="px-2 py-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => ac(k)}
                      className="bg-indigo-100 hover:bg-indigo-200 text-indigo-900 rounded-md px-2 py-0.5 text-xs font-semibold"
                    >
                      Aç
                    </button>{" "}
                    <button data-yaz="veri_yaz"
                      type="button"
                      onClick={() => sil(k)}
                      className="bg-red-100 hover:bg-red-200 text-red-800 rounded-md px-2 py-0.5 text-xs font-semibold"
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              ))}
              {kayitlar.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-5 text-center text-slate-600">
                    Henüz kayıtlı hesap yok. Programda hesabı yapıp &quot;Hesabı Kaydet&quot; düğmesine basın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {acilan && (
        <details className="bg-white rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-slate-800">
            Açılan kaydın o günkü sonucu: {acilan.baslik} ({tarihYaz(acilan.created_at)})
          </summary>
          <p className="text-xs text-slate-600 mt-1">
            Aşağıdaki metin kayıt anında programın verdiği sonuçtur. Girdiler programa yeniden yüklendi;
            program formülleri sonradan değişirse ekrandaki sonuç bu metinden farklı çıkabilir.
          </p>
          <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap text-xs text-slate-800 bg-slate-50 rounded p-2">
            {acilan.sonuc_metin || "(sonuç metni kaydedilmemiş)"}
          </pre>
        </details>
      )}

      <iframe
        ref={frameRef}
        src="/kaynakli-imalat.html"
        title="Kaynaklı İmalat Mühendislik Paketi"
        onLoad={() => {
          imzaEkle(frameRef.current?.contentDocument);
          setHazir(true);
        }}
        className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
        style={{ minHeight: "calc(100vh - 10.5rem)" }}
      />
    </>
  );
}

export default function KaynakliImalatClient() {
  return (
    <SessionProvider>
      <Icerik />
    </SessionProvider>
  );
}
