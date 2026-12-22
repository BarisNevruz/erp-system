"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ASAMALAR,
  asamaDurumKaydet,
  asamalariGetir,
  durumOf,
  type AsamaDurum,
  type AsamaKayit,
} from "@/lib/asama";

const OK = 30; // iki aşama arasındaki ok alanı (px)

const STIL: Record<AsamaDurum, { kenar: string; zemin: string; yazi: string; simge: string; renk: string }> = {
  Bekliyor: { kenar: "#cbd5e1", zemin: "#f8fafc", yazi: "#334155", simge: "○", renk: "#64748b" },
  Yapıldı: { kenar: "#16a34a", zemin: "#f0fdf4", yazi: "#14532d", simge: "✓", renk: "#16a34a" },
  Yapılmadı: { kenar: "#dc2626", zemin: "#fef2f2", yazi: "#7f1d1d", simge: "✗", renk: "#dc2626" },
};

/**
 * Üretim akış diyagramı: aşamalar sırayla, yılan düzeninde (→ ↓ ←) gösterilir.
 * Bir aşamaya tıklamak durumu değiştirir: Bekliyor → Yapıldı → Yapılmadı → Bekliyor.
 */
export default function AsamaDiyagrami({
  productionId,
  uretimNo,
  onChanged,
}: {
  productionId: string;
  uretimNo: string;
  onChanged?: () => void | Promise<void>;
}) {
  const [kayitlar, setKayitlar] = useState<AsamaKayit[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [kolon, setKolon] = useState(5);
  const kap = useRef<HTMLDivElement>(null);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    const { veri, hata: h } = await asamalariGetir(productionId);
    setKayitlar(veri);
    setHata(h ? "Aşamalar alınamadı: " + h : "");
    setYukleniyor(false);
  }, [productionId]);

  useEffect(() => {
    yukle();
  }, [yukle]);

  useEffect(() => {
    const el = kap.current;
    if (!el) return;
    const hesapla = () => {
      const w = el.clientWidth;
      setKolon(w < 520 ? 2 : w < 860 ? 4 : 5);
    };
    hesapla();
    const ro = new ResizeObserver(hesapla);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const durumlar = new Map<string, AsamaDurum>();
  const tarihler = new Map<string, string>();
  kayitlar.forEach((k) => {
    durumlar.set(k.stage_name, durumOf(k));
    if (k.end_date) tarihler.set(k.stage_name, k.end_date);
  });
  const durumu = (a: string): AsamaDurum => durumlar.get(a) || "Bekliyor";

  const yapildi = ASAMALAR.filter((a) => durumu(a) === "Yapıldı").length;
  const yapilmadi = ASAMALAR.filter((a) => durumu(a) === "Yapılmadı").length;
  const bekliyor = ASAMALAR.length - yapildi - yapilmadi;
  const yuzde = Math.round(((yapildi + yapilmadi) / ASAMALAR.length) * 100);

  // Kayıtlar sırayla yazılır (aynı üretimde yarış olmasın); ekran anında güncellenir.
  const sira = useRef<Promise<void>>(Promise.resolve());
  const [bekleyen, setBekleyen] = useState(0);

  function sec(asama: string, yeni: AsamaDurum) {
    if (durumu(asama) === yeni) return;
    setHata("");
    const bugun = new Date();
    const p2 = (n: number) => String(n).padStart(2, "0");
    const gun = `${bugun.getFullYear()}-${p2(bugun.getMonth() + 1)}-${p2(bugun.getDate())}`;
    setKayitlar((onceki) => {
      const var_ = onceki.some((k) => k.stage_name === asama);
      const guncelle = (k: AsamaKayit): AsamaKayit => ({
        ...k,
        durum: yeni,
        completed: yeni === "Yapıldı",
        end_date: yeni === "Bekliyor" ? null : gun,
      });
      return var_
        ? onceki.map((k) => (k.stage_name === asama ? guncelle(k) : k))
        : [
            ...onceki,
            guncelle({ id: "gecici-" + asama, production_id: productionId, stage_name: asama }),
          ];
    });
    setBekleyen((n) => n + 1);
    sira.current = sira.current.then(async () => {
      const h = await asamaDurumKaydet(productionId, uretimNo, asama, yeni);
      setBekleyen((n) => n - 1);
      if (h) {
        setHata(h);
        await yukle();
        return;
      }
      await onChanged?.();
    });
  }

  const satirlar: string[][] = [];
  for (let i = 0; i < ASAMALAR.length; i += kolon) satirlar.push(ASAMALAR.slice(i, i + kolon) as unknown as string[]);
  const dugumGenislik = `calc((100% - ${(kolon - 1) * OK}px) / ${kolon})`;

  return (
    <div ref={kap} style={{ width: "100%" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 10, fontSize: 13 }}>
        <b style={{ color: "#0f172a" }}>Üretim Akış Diyagramı</b>
        <span style={{ color: STIL.Yapıldı.renk }}>✓ Yapıldı: <b>{yapildi}</b></span>
        <span style={{ color: STIL.Yapılmadı.renk }}>✗ Yapılmadı: <b>{yapilmadi}</b></span>
        <span style={{ color: STIL.Bekliyor.renk }}>○ Bekliyor: <b>{bekliyor}</b></span>
        <span style={{ marginLeft: "auto", color: "#0f172a" }}>İlerleme: <b>%{yuzde}</b></span>
      </div>
      <div style={{ height: 8, background: "#e2e8f0", borderRadius: 999, overflow: "hidden", marginBottom: 12 }}>
        <div style={{ width: `${yuzde}%`, height: 8, background: "#16a34a", transition: "width .2s" }} />
      </div>
      <p style={{ fontSize: 12, color: "#64748b", margin: "0 0 10px" }}>
        Her aşamada ✓ Yapıldı, ✗ Yapılmadı (yapılmayacak), ○ Bekliyor düğmelerinden birini seçin. Yapılmadı işaretliler raporda ayrıca listelenir.
        {yukleniyor ? " Yükleniyor..." : ""}
        {bekleyen > 0 ? " Kaydediliyor..." : ""}
      </p>
      {hata && (
        <p style={{ fontSize: 13, color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "6px 10px", margin: "0 0 10px" }}>
          {hata}
        </p>
      )}

      {satirlar.map((satir, si) => {
        const ters = si % 2 === 1;
        return (
          <div key={si}>
            <div style={{ display: "flex", flexDirection: ters ? "row-reverse" : "row", alignItems: "stretch" }}>
              {satir.map((asama, i) => {
                const d = durumu(asama);
                const s = STIL[d];
                const sira_no = si * kolon + i + 1;
                const sonVar = i < satir.length - 1;
                return (
                  <div key={asama} style={{ display: "contents" }}>
                    <div
                      style={{
                        flex: `0 0 ${dugumGenislik}`,
                        minWidth: 0,
                        textAlign: "center",
                        padding: "8px 4px",
                        border: `2px solid ${s.kenar}`,
                        background: s.zemin,
                        color: s.yazi,
                        borderRadius: 10,
                      }}
                    >
                      <div style={{ fontSize: 22, lineHeight: 1, color: s.renk, fontWeight: 700 }}>{s.simge}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4, overflowWrap: "anywhere" }}>
                        {sira_no}. {asama}
                      </div>
                      <div style={{ fontSize: 11, marginTop: 2, color: s.renk }}>
                        {d}
                        {d !== "Bekliyor" && tarihler.get(asama) ? ` · ${tarihler.get(asama)}` : ""}
                      </div>
                      <div style={{ display: "flex", gap: 4, justifyContent: "center", marginTop: 6 }}>
                        {(["Yapıldı", "Yapılmadı", "Bekliyor"] as AsamaDurum[]).map((hedef) => {
                          const aktif = d === hedef;
                          const hs = STIL[hedef];
                          return (
                            <button
                              key={hedef}
                              type="button"
                              onClick={() => sec(asama, hedef)}
                              title={`${asama}: ${hedef} olarak işaretle`}
                              aria-label={`${asama}: ${hedef} olarak işaretle`}
                              aria-pressed={aktif}
                              style={{
                                minWidth: 30,
                                height: 28,
                                padding: "0 6px",
                                borderRadius: 6,
                                fontSize: 15,
                                fontWeight: 700,
                                cursor: "pointer",
                                border: `1.5px solid ${hs.kenar}`,
                                background: aktif ? hs.renk : "#fff",
                                color: aktif ? "#fff" : hs.renk,
                              }}
                            >
                              {hs.simge}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {sonVar && (
                      <div
                        aria-hidden="true"
                        style={{ flex: `0 0 ${OK}px`, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 20 }}
                      >
                        {ters ? "←" : "→"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {si < satirlar.length - 1 && (
              <div
                aria-hidden="true"
                style={{
                  display: "flex",
                  justifyContent: ters ? "flex-start" : "flex-end",
                  height: 26,
                  alignItems: "center",
                  color: "#94a3b8",
                  fontSize: 20,
                  paddingInline: `calc(${dugumGenislik} / 2 - 8px)`,
                }}
              >
                ↓
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
