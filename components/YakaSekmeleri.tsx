"use client";

import type { YakaFiltre } from "@/lib/kisi";

type Props = {
  deger: YakaFiltre;
  onChange: (f: YakaFiltre) => void;
  sayilar: { tumu: number; beyaz: number; mavi: number };
};

// Kişi listelerini Tümü / Beyaz yaka / Mavi yaka olarak ayırır. Her iki yakayı da işaretli kişi iki listede de görünür.
export default function YakaSekmeleri({ deger, onChange, sayilar }: Props) {
  const secenekler: { k: YakaFiltre; ad: string; n: number }[] = [
    { k: "tumu", ad: "Tüm kişiler", n: sayilar.tumu },
    { k: "beyaz", ad: "Beyaz yaka", n: sayilar.beyaz },
    { k: "mavi", ad: "Mavi yaka", n: sayilar.mavi },
  ];
  return (
    <div className="flex flex-wrap gap-2" data-tf-skip="1" role="tablist">
      {secenekler.map((s) => (
        <button
          key={s.k}
          type="button"
          role="tab"
          aria-selected={deger === s.k}
          onClick={() => onChange(s.k)}
          className={`keep-size rounded-full border px-4 py-1.5 text-sm font-semibold ${
            deger === s.k
              ? "border-blue-600 bg-blue-600 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          {s.ad} ({s.n})
        </button>
      ))}
    </div>
  );
}
