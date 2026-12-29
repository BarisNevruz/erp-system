"use client";
import { useMemo, useState } from "react";
import { GOSTERGELER, KAYITLAR, SAYFALAR, sayfaBul } from "@/lib/kilavuz/sayfalar";

const kirp = (t: string, n: number) => {
  const s: string[] = [];
  let r = "";
  t.split(" ").forEach((k) => {
    if ((r + " " + k).trim().length > n) {
      s.push(r);
      r = k;
    } else r = (r + " " + k).trim();
  });
  return [...s, r].filter(Boolean);
};

/** Giriş yeri → kayıt → görünen yerler. Çizim, sayfa kayıtlarından kendiliğinden oluşur. */
export default function VeriHaritasi({ ac }: { ac: (id: string) => void }) {
  const girisler = useMemo(() => SAYFALAR.filter((s) => s.yazar?.length), []);
  const [id, setId] = useState("veri-girisi--musteri-siparisi");
  const [ara, setAra] = useState("");
  const s = sayfaBul(id)!;
  const kayit = s.yazar || [];
  const etki = s.etki || [];
  const satir = Math.max(kayit.length * 76, etki.length * 66, 120);
  const H = satir + 50;
  const y = (i: number, n: number, h: number) => 40 + (satir - n * h) / 2 + i * h + (h - (h === 76 ? 60 : 56)) / 2;
  const kutu = (x: number, yy: number, w: number, h: number, dolgu: string, cizgi: string) => <rect x={x} y={yy} width={w} height={h} rx={8} fill={dolgu} stroke={cizgi} strokeWidth={1.5} />;
  const q = ara.toLocaleLowerCase("tr-TR").trim();

  return (
    <div className="space-y-4">
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-lg font-bold">Buraya yazarsam nereye gider?</h2>
        <label className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          Bilgiyi girdiğim yer:
          <select id="harita-giris" value={id} onChange={(e) => setId(e.target.value)} className="bg-white border border-slate-300 rounded-md px-2 py-1 font-semibold">
            {[...new Set(girisler.map((g) => g.bolum))].map((b) => (
              <optgroup key={b} label={b}>
                {girisler.filter((g) => g.bolum === b).map((g) => <option key={g.id} value={g.id}>{g.ad}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="button" onClick={() => ac(id)} className="text-blue-700 underline">Bu sayfanın anlatımını aç</button>
        </label>
        <div className="overflow-x-auto mt-3">
          <svg viewBox={`0 0 960 ${H}`} role="img" aria-label={`${s.ad} sayfasına girilen bilginin gittiği yerler`} style={{ width: "100%", minWidth: 720, maxHeight: 620, background: "#f8fafc", borderRadius: 10 }} fontSize={13} fontFamily="Arial, sans-serif">
            {[["1. Girdiğiniz yer", 20], ["2. Saklandığı kayıt", 300], ["3. Değişen sayfalar", 610]].map(([t, x]) => <text key={t} x={x} y={24} fontWeight={700} fill="#334155">{t}</text>)}
            {kayit.map((_, i) => <path key={i} d={`M220 ${40 + satir / 2} C260 ${40 + satir / 2} 260 ${y(i, kayit.length, 76) + 30} 298 ${y(i, kayit.length, 76) + 30}`} fill="none" stroke="#2563eb" strokeWidth={2} />)}
            {etki.length > 0 && <path d={`M530 ${40 + satir / 2 - Math.min(satir / 2, kayit.length * 38) + 6} V${40 + satir / 2 + Math.min(satir / 2, kayit.length * 38) - 6}`} stroke="#94a3b8" strokeWidth={2} />}
            {etki.map((_, i) => <path key={i} d={`M532 ${40 + satir / 2} C572 ${40 + satir / 2} 570 ${y(i, etki.length, 66) + 28} 608 ${y(i, etki.length, 66) + 28}`} fill="none" stroke="#16a34a" strokeWidth={1.6} />)}
            {kutu(20, 40 + satir / 2 - 32, 200, 64, "#dbeafe", "#2563eb")}
            <text x={120} y={40 + satir / 2 - 6} textAnchor="middle" fill="#334155">{s.bolum}</text>
            <text x={120} y={40 + satir / 2 + 14} textAnchor="middle" fontWeight={700} fill="#0f172a">{s.ad}</text>
            {kayit.map((k, i) => (
              <g key={k}>
                {kutu(300, y(i, kayit.length, 76), 220, 60, "#fef9c3", "#ca8a04")}
                {kirp(KAYITLAR[k], 28).map((t, j, l) => <text key={j} x={410} y={y(i, kayit.length, 76) + 35 - (l.length - 1) * 8 + j * 16} textAnchor="middle" fontWeight={700} fill="#422006">{t}</text>)}
              </g>
            ))}
            {etki.map(([e, ne], i) => {
              const p = sayfaBul(e)!;
              return (
                <g key={e} onClick={() => ac(e)} style={{ cursor: "pointer" }}>
                  {kutu(610, y(i, etki.length, 66), 335, 56, "#dcfce7", "#16a34a")}
                  <text x={622} y={y(i, etki.length, 66) + 17} fontWeight={700} fill="#14532d">{p.simge} {p.bolum} &gt; {p.ad}</text>
                  {kirp(ne, 52).slice(0, 2).map((t, j) => <text key={j} x={622} y={y(i, etki.length, 66) + 34 + j * 14} fontSize={12} fill="#1e293b">{t}</text>)}
                </g>
              );
            })}
            {!etki.length && <text x={612} y={44 + satir / 2} fill="#475569">Yalnız bu sayfada görünür.</text>}
          </svg>
        </div>
        <p className="text-sm text-slate-600 mt-2">Yeşil kutuya basınca o sayfanın anlatımı açılır.</p>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-lg font-bold">Bu rakam nereden geliyor?</h2>
        <p className="text-sm text-slate-600">Bir sayı yanlışsa son sütundaki yerden düzeltilir.</p>
        <input id="harita-ara" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Rakam ara: toplam kg, geciken, süre..." className="mt-2 border border-slate-300 rounded-md px-3 py-1 text-sm w-full max-w-sm" />
        <div className="overflow-x-auto mt-2">
          <table data-tf-skip="1" className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-700"><tr>{["Nerede", "Gösterge", "Nasıl hesaplanır", "Nereden düzeltilir"].map((h) => <th key={h} className="text-left px-2 py-1.5">{h}</th>)}</tr></thead>
            <tbody>
              {GOSTERGELER.filter((g) => !q || g.join(" ").toLocaleLowerCase("tr-TR").includes(q)).map(([n, g, h, d]) => (
                <tr key={n + g} className="border-t border-slate-100 align-top">
                  <td className="px-2 py-1.5 whitespace-nowrap">{n}</td>
                  <td className="px-2 py-1.5 font-semibold">{g}</td>
                  <td className="px-2 py-1.5">{h}</td>
                  <td className="px-2 py-1.5"><button type="button" onClick={() => ac(d)} className="text-blue-700 underline text-left">{sayfaBul(d)!.bolum} &gt; {sayfaBul(d)!.ad}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
