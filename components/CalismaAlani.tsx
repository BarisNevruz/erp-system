"use client";

import KisiSecici from "@/components/KisiSecici";
import { useIsKollari } from "@/lib/is-kollari";
import { adamSaat, CALISMA_ASAMALARI, saatYaz, type Calisma, type IsSecenek } from "@/lib/calisma";
import { kisiDegeriniAyir, type Kisi } from "@/lib/kisi";
import { MESAI_TURU, mesaiOnizle } from "@/lib/mesai";
import type { Tatil } from "@/lib/takvim";

const KUTU = "w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-3 mt-2 min-h-[48px]";

/** Araç, aşama, iş bölümü, yapanlar ve kişi başı saat. Adam-saat kendiliğinden hesaplanır. */
export default function CalismaAlani({ deger, onChange, isler, kisiler, isSec = true, asamaSec = true, tarih = "", tatiller }: { deger: Calisma; onChange: (c: Calisma) => void; isler: IsSecenek[]; kisiler?: Kisi[]; isSec?: boolean; asamaSec?: boolean; /** Mesai tahmini için çalışma günü ve tatil listesi */ tarih?: string; tatiller?: Map<string, Tatil> }) {
  const set = (x: Partial<Calisma>) => onChange({ ...deger, ...x });
  const as = adamSaat(deger);
  const mesai = tarih && tatiller ? mesaiOnizle(deger, tarih, tatiller) : null;
  const { adlar: kollar, hata } = useIsKollari();
  const adli = kisiDegeriniAyir(deger.kisiler).length;
  const eskiIs = deger.production_id && !isler.some((x) => x.id === deger.production_id);
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-900 ${isSec ? "xl:grid-cols-[1.7fr_1.2fr_1.3fr_1.8fr_0.7fr_0.8fr_0.7fr]" : asamaSec ? "xl:grid-cols-[1.2fr_1.3fr_2fr_0.7fr_0.8fr_0.7fr]" : "xl:grid-cols-[1.4fr_2.2fr_0.7fr_0.8fr_0.7fr]"}`}>
      {isSec && (
        <label className="font-semibold min-w-0">
          Üretim no
          <select className={KUTU} value={deger.production_id} onChange={(e) => { const y = isler.find((x) => x.id === e.target.value); set({ production_id: e.target.value, stage_name: deger.stage_name || (y && CALISMA_ASAMALARI.includes(y.son_asama) ? y.son_asama : "") }); }}>
            <option value="">Araçla ilgili değil</option>
            {eskiIs && <option value={deger.production_id}>Kayıtlı araç</option>}
            {isler.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
          </select>
        </label>
      )}
      {asamaSec && <label className="font-semibold min-w-0">
        Aşama
        <select className={KUTU} value={deger.stage_name} onChange={(e) => set({ stage_name: e.target.value })}>
          <option value="">Seçilmedi</option>
          {deger.stage_name && !CALISMA_ASAMALARI.includes(deger.stage_name) && <option>{deger.stage_name}</option>}
          {CALISMA_ASAMALARI.map((x) => <option key={x}>{x}</option>)}
        </select>
      </label>}
      <label className="font-semibold min-w-0">
        İş bölümü
        <select data-is-kolu className={KUTU} value={deger.is_kolu} onChange={(e) => set({ is_kolu: e.target.value })}>
          <option value="">{hata ? "Liste alınamadı" : "Seçilmedi"}</option>
          {deger.is_kolu && !kollar.includes(deger.is_kolu) && <option>{deger.is_kolu}</option>}
          {kollar.map((x) => <option key={x}>{x}</option>)}
        </select>
      </label>
      <div className="min-w-0">
        <span className="font-semibold">Yapanlar</span>
        <KisiSecici value={deger.kisiler} onChange={(v) => set({ kisiler: v })} liste={kisiler} placeholder="Bir veya daha çok kişi seçin" />
      </div>
      <label className="font-semibold min-w-0">
        Kişi sayısı
        <input className={KUTU + (adli ? " bg-slate-100" : "")} inputMode="numeric" title="Kişi adı seçilince kendiliğinden dolar. Adı listede olmayanlar için sayı yazın." placeholder="Örnek: 2" value={adli || deger.sayi} readOnly={!!adli} onChange={(e) => set({ sayi: e.target.value.replace(/\D/g, "") })} />
      </label>
      <label className="font-semibold min-w-0">
        Kişi başı saat
        <input className={KUTU} inputMode="decimal" placeholder="Örnek: 4" value={deger.saat} onChange={(e) => set({ saat: e.target.value.replace(/[^\d.,]/g, "") })} />
      </label>
      <div className="min-w-0">
        <span className="font-semibold">Adam-saat</span>
        <output className="block mt-2 min-h-[48px] rounded-xl bg-slate-100 border border-slate-200 px-3 py-3 font-bold">{as ? saatYaz(as) : "-"}</output>
        {!!mesai?.saat && <span data-mesai className="block mt-1 text-xs font-bold text-orange-800" title={MESAI_TURU[mesai.tur]}>Mesai: {saatYaz(mesai.saat)}</span>}
      </div>
    </div>
  );
}
