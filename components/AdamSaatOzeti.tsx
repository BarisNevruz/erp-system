"use client";

import { useMemo, useState } from "react";
import { exportXlsx, printRowsPdf } from "@/lib/export";
import { saatYaz } from "@/lib/calisma";
import { MESAI_TURLERI, MESAI_TURU } from "@/lib/mesai";
import { tarihMetni, type GunTuru } from "@/lib/takvim";

export type SaatSatiri = { tarih: string; is: string; asama: string; bolum: string; kisi: string; saat: number; /** saatin fazla mesai olan kısmı */ mesai: number; tur: GunTuru };
const GRUP = { bolum: "İş bölümü", is: "Üretim", asama: "Aşama", kisi: "Kişi" } as const;
type Grup = keyof typeof GRUP;

/** Gerçekleşen saatlerin iş bölümü, araç, aşama ve kişi bazında toplamı. */
export default function AdamSaatOzeti({ satirlar }: { satirlar: SaatSatiri[] }) {
  const bugun = tarihMetni(new Date());
  const [bas, setBas] = useState(bugun.slice(0, 8) + "01");
  const [son, setSon] = useState(bugun);
  const [grup, setGrup] = useState<Grup>("bolum");
  const [ara, setAra] = useState("");
  const liste = useMemo(() => satirlar.filter((x) => x.saat > 0 && (!bas || x.tarih >= bas) && (!son || x.tarih <= son)), [satirlar, bas, son]);
  const topla = (l: SaatSatiri[], g: Grup) => {
    const m = new Map<string, { saat: number; mesai: number; gun: Set<string>; kisi: Set<string> }>();
    l.forEach((x) => { const r = m.get(x[g]) || { saat: 0, mesai: 0, gun: new Set(), kisi: new Set() }; r.saat += x.saat; r.mesai += x.mesai; r.gun.add(x.tarih); r.kisi.add(x.kisi); m.set(x[g], r); });
    return [...m].map(([ad, r]) => ({ ad, saat: r.saat, mesai: r.mesai, gun: r.gun.size, kisi: r.kisi.size })).sort((a, b) => b.saat - a.saat);
  };
  const q = ara.trim().toLocaleLowerCase("tr-TR");
  const suz = liste.filter((x) => !q || `${x.is} ${x.asama} ${x.bolum} ${x.kisi}`.toLocaleLowerCase("tr-TR").includes(q));
  const ozet = topla(suz, grup), toplam = suz.reduce((t, x) => t + x.saat, 0);
  const mesaisi = (l: SaatSatiri[], t?: GunTuru) => l.reduce((n, x) => n + (!t || x.tur === t ? x.mesai : 0), 0), mesai = mesaisi(suz);
  const mesaiDokumu = MESAI_TURLERI.filter((t) => mesaisi(suz, t)).map((t) => `${MESAI_TURU[t]} ${saatYaz(mesaisi(suz, t))}`).join(" · ");
  /** Kişi başına, mesainin hangi günden geldiği. */
  const kisiMesaisi = () => topla(suz, "kisi").filter((r) => r.mesai).sort((a, b) => b.mesai - a.mesai).map((r) => { const l = suz.filter((x) => x.kisi === r.ad); return { Kişi: r.ad, ...Object.fromEntries(MESAI_TURLERI.map((t) => [MESAI_TURU[t], mesaisi(l, t)])), "Toplam fazla mesai": r.mesai }; });
  const satir = (g: Grup) => topla(suz, g).map((r) => ({ [GRUP[g]]: r.ad, "Adam-saat": r.saat, "Normal saat": r.saat - r.mesai, "Fazla mesai": r.mesai, Gün: r.gun, "Kişi sayısı": r.kisi }));
  /** Her araçta hangi iş bölümü kaç saat çalışmış. */
  const capraz = () => { const b = topla(suz, "bolum").map((x) => x.ad); return topla(suz, "is").map((r) => ({ Üretim: r.ad, ...Object.fromEntries(b.map((k) => [k, suz.filter((x) => x.is === r.ad && x.bolum === k).reduce((t, x) => t + x.saat, 0)])), Toplam: r.saat, "Bunun fazla mesaisi": r.mesai })); };
  const ad = `adam-saat-${bas || "bastan"}-${son || "bugun"}`;
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm text-slate-900">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <h2 className="text-lg font-bold mr-auto">Adam-saat özeti: {saatYaz(toplam)} saat <span className="block text-sm font-bold text-orange-800">Fazla mesai: {saatYaz(mesai)} saat{mesaiDokumu && <span className="font-normal"> ({mesaiDokumu})</span>}</span></h2>
        <label className="font-semibold">Başlangıç<input type="date" value={bas} onChange={(e) => setBas(e.target.value)} className="block border border-slate-300 rounded-md px-2 py-1" /></label>
        <label className="font-semibold">Bitiş<input type="date" value={son} onChange={(e) => setSon(e.target.value)} className="block border border-slate-300 rounded-md px-2 py-1" /></label>
        <input aria-label="Adam-saat özetinde ara" placeholder="Üretim no, bölüm, kişi ara" value={ara} onChange={(e) => setAra(e.target.value)} className="border border-slate-300 rounded-md px-2 py-1" />
        <span className="flex gap-1">{(Object.keys(GRUP) as Grup[]).map((g) => <button key={g} type="button" aria-pressed={grup === g} onClick={() => setGrup(g)} className={`border rounded-md px-2 py-1 font-semibold ${grup === g ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300"}`}>{GRUP[g]} bazında</button>)}</span>
        <span className="flex gap-1">
          <button type="button" data-yaz="disa_aktar" className="bg-emerald-600 text-white rounded-md px-2 py-1 font-semibold" onClick={() => suz.length ? void exportXlsx([...(Object.keys(GRUP) as Grup[]).map((g) => ({ name: GRUP[g] + " bazında", rows: satir(g) })), { name: "Üretim ve iş bölümü", rows: capraz() }, { name: "Fazla mesai", rows: mesai ? kisiMesaisi() : [{ Bilgi: "Bu aralıkta fazla mesai yok." }] }, { name: "Döküm", rows: [...suz].sort((a, b) => a.tarih.localeCompare(b.tarih)).map((x) => ({ Tarih: x.tarih, Üretim: x.is, Aşama: x.asama, "İş bölümü": x.bolum, Kişi: x.kisi, Saat: x.saat, "Normal saat": x.saat - x.mesai, "Fazla mesai": x.mesai, "Mesai türü": x.mesai ? MESAI_TURU[x.tur] : "" })) }], ad) : alert("Bu aralıkta girilmiş çalışma saati yok.")}>Excel indir</button>
          <button type="button" data-yaz="disa_aktar" className="bg-rose-600 text-white rounded-md px-2 py-1 font-semibold" onClick={() => suz.length ? printRowsPdf(`Adam-saat özeti (${GRUP[grup]} bazında)`, satir(grup), `${bas || "baştan"} - ${son || "bugün"}. Toplam ${saatYaz(toplam)} adam-saat, bunun ${saatYaz(mesai)} saati fazla mesai${mesaiDokumu ? ` (${mesaiDokumu})` : ""}.`) : alert("Bu aralıkta girilmiş çalışma saati yok.")}>PDF indir</button>
        </span>
      </div>
      <div className="overflow-x-auto mt-3"><table data-tf-page="15" className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-700"><tr><th className="px-2 py-1 text-left">{GRUP[grup]}</th><th className="px-2 py-1 text-right">Adam-saat</th><th className="px-2 py-1 text-right">Normal saat</th><th className="px-2 py-1 text-right">Fazla mesai</th><th className="px-2 py-1 text-right">Gün</th><th className="px-2 py-1 text-right">Kişi sayısı</th></tr></thead>
        <tbody>
          {ozet.map((r) => <tr key={r.ad} className="border-t border-slate-100"><td className="px-2 py-1">{r.ad}</td><td className="px-2 py-1 text-right font-bold">{saatYaz(r.saat)}</td><td className="px-2 py-1 text-right">{saatYaz(r.saat - r.mesai)}</td><td className="px-2 py-1 text-right font-bold text-orange-800">{r.mesai ? saatYaz(r.mesai) : "-"}</td><td className="px-2 py-1 text-right">{r.gun}</td><td className="px-2 py-1 text-right">{r.kisi}</td></tr>)}
          {!ozet.length && <tr><td colSpan={6} className="px-2 py-4 text-slate-600">Bu aralıkta girilmiş çalışma saati yok. Saatleri Veri Girişi &gt; Günlük Faaliyet&apos;ten girin.</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}
