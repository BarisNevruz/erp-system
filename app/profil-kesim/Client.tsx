"use client";

import { useEffect, useRef, useState } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { supabase } from "@/lib/supabase";
import { disaAktarmaIzni } from "@/lib/yetki-istemci";
import { imzaEkle } from "@/lib/imza";
import { exportXlsx, fileStamp, slugName } from "@/lib/export";
import {
  captureGirdi,
  captureSonuc,
  excelSayfalari,
  ozetYaz,
  restoreGirdi,
  sonucVarMi,
  type ProfilGirdi,
  type ProfilSonuc,
} from "@/lib/profil-kesim-state";

type Kayit = {
  id: string;
  created_at: string;
  baslik: string;
  kaydeden: string | null;
  girdiler: ProfilGirdi;
  sonuc: ProfilSonuc | null;
  ozet: string | null;
};

const tarihYaz = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });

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

  useEffect(() => {
    void listele();
  }, []);

  async function listele() {
    const { data, error } = await supabase
      .from("profil_kesim_hesaplar")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) {
      setHata("Kayıtlı hesaplar okunamadı: " + error.message);
      return;
    }
    setKayitlar((data || []) as Kayit[]);
  }

  function pencere(): Window | null {
    try {
      return frameRef.current?.contentWindow || null;
    } catch {
      return null;
    }
  }

  function bildir(m: string, h = "") {
    setMesaj(m);
    setHata(h);
  }

  async function kaydet() {
    bildir("");
    const win = pencere();
    if (!win || !hazir) return bildir("", "Program henüz yüklenmedi, birkaç saniye sonra tekrar deneyin.");
    const girdi = captureGirdi(win);
    if (!girdi) return bildir("", "Programdaki veriler okunamadı.");
    const sonuc = captureSonuc(win.document);
    if (!sonuc) {
      return bildir("", "Önce programda HESAPLA düğmesine basın, sonra kaydedin.");
    }
    setMesgul(true);
    const simdi = new Date().toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
    const ad = baslik.trim() || `Profil kesim – ${simdi}`;
    const { error } = await supabase.from("profil_kesim_hesaplar").insert({
      baslik: ad,
      kaydeden: session?.user?.email || null,
      girdiler: girdi,
      sonuc,
      ozet: ozetYaz(sonuc, girdi),
    });
    setMesgul(false);
    if (error) return bildir("", "Hesap kaydedilemedi: " + error.message);
    setBaslik("");
    bildir(`Kaydedildi: ${ad}`);
    await listele();
  }

  function ac(k: Kayit) {
    const win = pencere();
    if (!win || !hazir) return bildir("", "Program henüz yüklenmedi.");
    if (!confirm("Programdaki mevcut liste bu kayıtla değiştirilecek. Devam edilsin mi?")) return;
    const ok = restoreGirdi(win, k.girdiler, !!k.sonuc);
    if (!ok) return bildir("", "Kayıt açılamadı.");
    bildir(`Açıldı: ${k.baslik}`);
  }

  async function sil(k: Kayit) {
    if (!confirm(`"${k.baslik}" kaydını silmek istiyor musunuz? Bu işlem geri alınamaz.`)) return;
    const { error } = await supabase.from("profil_kesim_hesaplar").delete().eq("id", k.id);
    if (error) return bildir("", "Silinemedi: " + error.message);
    await listele();
  }

  async function excelAl(g: ProfilGirdi, s: ProfilSonuc | null, ad: string) {
    try {
      await exportXlsx(excelSayfalari(g, s), `profil-kesim-${slugName(ad)}-${fileStamp()}`);
    } catch (e: any) {
      bildir("", "Excel oluşturulamadı: " + (e?.message || e));
    }
  }

  function excelMevcut() {
    bildir("");
    const win = pencere();
    if (!win || !hazir) return bildir("", "Program henüz yüklenmedi.");
    const g = captureGirdi(win);
    if (!g) return bildir("", "Programdaki veriler okunamadı.");
    const s = captureSonuc(win.document);
    if (!s) return bildir("", "Önce programda HESAPLA düğmesine basın.");
    void excelAl(g, s, "hesap");
  }

  function pdfMevcut() {
    bildir("");
    const win = pencere();
    if (!win || !hazir) return bildir("", "Program henüz yüklenmedi.");
    if (!sonucVarMi(win.document)) return bildir("", "Önce programda HESAPLA düğmesine basın.");
    if (!disaAktarmaIzni()) return;
    win.focus();
    win.print();
  }

  const btn = "rounded-md px-3 py-1 text-sm font-semibold border keep-size";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h1 className="text-base font-bold text-slate-900 mr-2">Profil Kesim Optimizasyonu</h1>
        <input
          value={baslik}
          onChange={(e) => setBaslik(e.target.value)}
          placeholder="Kayıt adı (boşsa otomatik: tarih)"
          className="border border-slate-300 rounded-md px-2 py-1 text-sm text-slate-900 w-64"
          maxLength={120}
        />
        <button data-yaz="veri_yaz" type="button" onClick={kaydet} disabled={!hazir || mesgul}
          className={`${btn} bg-green-100 hover:bg-green-200 text-green-900 border-green-200 disabled:opacity-50`}>
          {mesgul ? "Kaydediliyor..." : "Hesabı Kaydet"}
        </button>
        <button data-yaz="disa_aktar" type="button" onClick={excelMevcut} disabled={!hazir}
          className={`${btn} bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-200 disabled:opacity-50`}>
          Excel
        </button>
        <button data-yaz="disa_aktar" type="button" onClick={pdfMevcut} disabled={!hazir}
          className={`${btn} bg-rose-100 hover:bg-rose-200 text-rose-900 border-rose-200 disabled:opacity-50`}>
          PDF
        </button>
        <button type="button" onClick={() => setListeAcik(!listeAcik)} aria-expanded={listeAcik}
          className={`${btn} bg-blue-100 hover:bg-blue-200 text-blue-900 border-blue-200`}>
          {listeAcik ? "▾" : "▸"} Kayıtlı Hesaplar ({kayitlar.length})
        </button>
        <a href="/profil-kesim.html" target="_blank" rel="noopener noreferrer"
          className="ml-auto text-xs font-semibold text-blue-700 hover:underline">
          Yeni sekmede aç ↗
        </a>
      </div>

      {(mesaj || hata) && (
        <p className={`px-1 text-sm ${hata ? "text-red-600" : "text-green-700"}`}>{hata || mesaj}</p>
      )}

      {listeAcik && (
        <div className="bg-white rounded-lg border border-slate-200 overflow-auto max-h-[38vh]" data-tf-skip="1">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700 sticky top-0">
              <tr>
                <th className="px-2 py-1.5 text-left">Tarih</th>
                <th className="px-2 py-1.5 text-left">Kayıt adı</th>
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
                  <td className="px-2 py-1 text-slate-700 max-w-[420px] truncate" title={k.ozet || ""}>{k.ozet || "-"}</td>
                  <td className="px-2 py-1 text-slate-700">{k.kaydeden || "-"}</td>
                  <td className="px-2 py-1 whitespace-nowrap">
                    <button type="button" onClick={() => ac(k)}
                      className="bg-indigo-100 hover:bg-indigo-200 text-indigo-900 rounded-md px-2 py-0.5 text-xs font-semibold">Aç</button>{" "}
                    <button data-yaz="disa_aktar" type="button" onClick={() => excelAl(k.girdiler, k.sonuc, k.baslik)}
                      className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-md px-2 py-0.5 text-xs font-semibold">Excel</button>{" "}
                    <button data-yaz="veri_yaz" type="button" onClick={() => sil(k)}
                      className="bg-red-100 hover:bg-red-200 text-red-800 rounded-md px-2 py-0.5 text-xs font-semibold">Sil</button>
                  </td>
                </tr>
              ))}
              {kayitlar.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-5 text-center text-slate-600">
                    Henüz kayıtlı hesap yok. Programda HESAPLA&apos;ya basıp &quot;Hesabı Kaydet&quot; düğmesini kullanın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <iframe
        ref={frameRef}
        src="/profil-kesim.html"
        title="Lazer Kesim ve Profil Yerleşim Optimizasyonu"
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

export default function ProfilKesimClient() {
  return (
    <SessionProvider>
      <Icerik />
    </SessionProvider>
  );
}
