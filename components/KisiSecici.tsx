"use client";

import { useEffect, useMemo, useState } from "react";
import {
  kisileriGetir,
  kisiBul,
  kisiDegeriniAyir,
  kisiDegeriniBirlestir,
  yakayaUyar,
  type Kisi,
  type YakaFiltre,
} from "@/lib/kisi";

type Props = {
  /** Kayıtlı değer: "Ad Soyad" veya "Ad Soyad-Ad Soyad" */
  value: string;
  onChange: (deger: string) => void;
  /** Birden fazla kişi seçilebilsin mi */
  coklu?: boolean;
  placeholder?: string;
  /** Verilirse kişiler yeniden okunmaz (aynı sayfada çok seçici varken). */
  liste?: Kisi[];
};

// Kişi listesinden seçim: yaka türüne göre süzülür, arama yapılır. Elle ad yazılmaz.
export default function KisiSecici({ value, onChange, coklu = true, placeholder = "Kişi seçiniz", liste: hazir }: Props) {
  const [okunan, setListe] = useState<Kisi[]>([]);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(!hazir);
  const liste = hazir || okunan;
  const okuma = !hazir;
  const [acik, setAcik] = useState(false);
  const [yaka, setYaka] = useState<YakaFiltre>("tumu");
  const [ara, setAra] = useState("");

  useEffect(() => {
    if (!okuma) return;
    let iptal = false;
    kisileriGetir(true).then((r) => {
      if (iptal) return;
      setListe(r.veri);
      setHata(r.hata || "");
      setYukleniyor(false);
    });
    return () => {
      iptal = true;
    };
  }, [okuma]);

  const secili = useMemo(() => kisiDegeriniAyir(value), [value]);
  // Listede karşılığı olmayan eski kayıtlı adlar (örn. pasif yapılmış kişi) düzenlemede kaybolmasın.
  const eskiler = secili.filter((ad) => !kisiBul(liste, ad));

  const gorunen = liste.filter((k) => {
    if (!yakayaUyar(k, yaka)) return false;
    const t = ara.trim().toLocaleLowerCase("tr-TR");
    return !t || `${k.ad} ${k.birim}`.toLocaleLowerCase("tr-TR").includes(t);
  });

  function secimDegistir(ad: string) {
    const var_ = secili.some((x) => x.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"));
    let yeni: string[];
    if (!coklu) yeni = var_ ? [] : [ad];
    else yeni = var_ ? secili.filter((x) => x.toLocaleLowerCase("tr-TR") !== ad.toLocaleLowerCase("tr-TR")) : [...secili, ad];
    onChange(kisiDegeriniBirlestir(yeni));
    if (!coklu) setAcik(false);
  }

  const sayi = {
    tumu: liste.length,
    beyaz: liste.filter((k) => k.beyaz).length,
    mavi: liste.filter((k) => k.mavi).length,
  };

  return (
    <div className="relative" data-tf-skip="1">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        disabled={yukleniyor || !!hata}
        className="keep-size w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2 text-left min-h-[48px] disabled:opacity-60"
      >
        {yukleniyor
          ? "Kişiler yükleniyor..."
          : hata
            ? "Kişiler yüklenemedi"
            : secili.length === 0
              ? <span className="text-slate-500">{placeholder}</span>
              : secili.join(", ")}
      </button>
      {hata && <p className="mt-1 text-sm text-red-600">Kişi listesi alınamadı: {hata}</p>}

      {acik && (
        <div className="absolute z-40 mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 shadow-xl">
          <div className="flex flex-wrap gap-2 mb-2">
            {([
              ["tumu", "Tümü", sayi.tumu],
              ["beyaz", "Beyaz yaka", sayi.beyaz],
              ["mavi", "Mavi yaka", sayi.mavi],
            ] as [YakaFiltre, string, number][]).map(([k, ad, n]) => (
              <button
                key={k}
                type="button"
                onClick={() => setYaka(k)}
                className={`keep-size rounded-full border px-3 py-1 text-xs font-semibold ${
                  yaka === k ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                {ad} ({n})
              </button>
            ))}
          </div>

          <input
            value={ara}
            onChange={(e) => setAra(e.target.value)}
            placeholder="Kişi veya birim ara..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 mb-2"
          />

          <div className="max-h-56 overflow-y-auto">
            {gorunen.map((k) => {
              const isaretli = secili.some((x) => x.toLocaleLowerCase("tr-TR") === k.ad.toLocaleLowerCase("tr-TR"));
              return (
                <label
                  key={k.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-900 hover:bg-slate-100"
                >
                  <input
                    type={coklu ? "checkbox" : "radio"}
                    className="h-4 w-4 accent-blue-600"
                    checked={isaretli}
                    onChange={() => secimDegistir(k.ad)}
                  />
                  <span className="font-medium">{k.ad}</span>
                  {k.birim && <span className="text-slate-500">· {k.birim}</span>}
                </label>
              );
            })}
            {gorunen.length === 0 && (
              <p className="px-2 py-3 text-sm text-slate-500">
                Bu süzmeye uyan kişi yok. Kişileri Ayarlar sayfasındaki Kişi Listesi'nden ekleyip yaka türünü işaretleyin.
              </p>
            )}
          </div>

          {eskiler.length > 0 && (
            <p className="mt-2 text-xs text-amber-700">
              Listede olmayan eski kayıt: {eskiler.join(", ")} (Seçimi temizleyip listeden yeniden seçebilirsiniz)
            </p>
          )}

          <div className="mt-2 flex justify-between">
            <button
              type="button"
              onClick={() => onChange("")}
              className="keep-size text-xs text-slate-600 underline"
            >
              Seçimi temizle
            </button>
            <button
              type="button"
              onClick={() => setAcik(false)}
              className="keep-size rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-white"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
