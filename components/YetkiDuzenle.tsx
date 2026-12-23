"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { rolDuzelt } from "@/lib/roller";
import {
  YETKI_LISTESI,
  VARSAYILAN_YETKILER,
  etkinYetkiler,
  ozelYetkiDuzelt,
  ozelYetkiHesapla,
} from "@/lib/yetki";

type Kullanici = { id: number; email: string; full_name: string; role: string; active: boolean; yetkiler?: unknown };

// Yönetici bir kullanıcının yetkilerini rol varsayılanının üstüne ekleyerek veya çıkararak işaretler.
// Yalnızca farklar kaydedilir; rol değişirse varsayılan yetkiler yeni role göre gelir.
export default function YetkiDuzenle({ users, onSaved }: { users: Kullanici[]; onSaved: () => void }) {
  const [secilen, setSecilen] = useState<number | "">("");
  const kullanici = users.find((u) => u.id === secilen) || null;
  const rol = rolDuzelt(kullanici?.role);
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set());
  const [mesgul, setMesgul] = useState(false);
  const [bilgi, setBilgi] = useState("");

  const kayitli = useMemo(() => (kullanici ? new Set(etkinYetkiler(rol, kullanici.yetkiler)) : new Set<string>()), [kullanici, rol]);

  useEffect(() => {
    setIsaretli(new Set(kayitli));
    setBilgi("");
  }, [kayitli]);

  function degistir(k: string, v: boolean) {
    setIsaretli((o) => {
      const n = new Set(o);
      if (v) n.add(k);
      else n.delete(k);
      return n;
    });
  }

  const ozel = kullanici ? ozelYetkiHesapla(rol, isaretli) : { ver: [], al: [] };
  const degisti = kullanici
    ? JSON.stringify([...isaretli].sort()) !== JSON.stringify([...kayitli].sort())
    : false;

  async function kaydet(sifirla = false) {
    if (!kullanici) return;
    setMesgul(true);
    setBilgi("");
    const deger = sifirla || ((ozel.ver ?? []).length === 0 && (ozel.al ?? []).length === 0) ? null : ozel;
    const { error } = await supabase.from("profiles").update({ yetkiler: deger }).eq("id", kullanici.id);
    setMesgul(false);
    if (error) {
      setBilgi("Kaydedilemedi: " + error.message);
      return;
    }
    setBilgi(sifirla ? "Rol varsayılanına döndürüldü." : "Yetkiler kaydedildi. Kullanıcıda en geç 1 dakika içinde etkili olur.");
    onSaved();
  }

  const gruplar = Array.from(new Set(YETKI_LISTESI.map((y) => y.grup)));
  const ozelVarMi = (u: Kullanici) => {
    const o = ozelYetkiDuzelt(u.yetkiler);
    return (o.ver?.length || 0) + (o.al?.length || 0) > 0;
  };

  return (
    <div className="mt-8 border-t border-slate-200 pt-6" data-tf-skip="1">
      <h3 className="text-lg font-bold text-slate-900">Kullanıcı Yetkileri</h3>
      <p className="text-sm text-slate-600 mt-1 mb-4">
        Her rolün standart yetkileri vardır. Bir kullanıcı seçip kutuları işaretleyerek bu standardın üstüne yetki ekleyebilir
        veya çıkarabilirsiniz. Görüntüleyici rolünün standart yetkisi yoktur: yalnızca sayfaları açıp görebilir.
      </p>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select
          value={secilen}
          onChange={(e) => setSecilen(e.target.value ? Number(e.target.value) : "")}
          className="input min-w-[260px]"
          aria-label="Yetkisi düzenlenecek kullanıcı"
        >
          <option value="">Kullanıcı seçin</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name} ({rolDuzelt(u.role)}){ozelVarMi(u) ? " · özel yetki" : ""}{u.active ? "" : " · pasif"}
            </option>
          ))}
        </select>
        {kullanici && (
          <span className="text-sm text-slate-700">
            Rol: <b>{rol}</b> · standart yetki sayısı: {VARSAYILAN_YETKILER[rol].length}
          </span>
        )}
      </div>

      {kullanici && (
        <div className="space-y-4">
          {gruplar.map((g) => (
            <div key={g}>
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">{g}</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {YETKI_LISTESI.filter((y) => y.grup === g).map((y) => {
                  const varsayilan = VARSAYILAN_YETKILER[rol].includes(y.anahtar);
                  const kilitli = !!y.devredilemez;
                  const isaret = isaretli.has(y.anahtar);
                  const fark = !kilitli && isaret !== varsayilan;
                  return (
                    <label
                      key={y.anahtar}
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                        fark ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"
                      } ${kilitli ? "opacity-70" : "cursor-pointer"}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4"
                        checked={isaret}
                        disabled={kilitli || mesgul}
                        onChange={(e) => degistir(y.anahtar, e.target.checked)}
                      />
                      <span className="min-w-0">
                        <span className="font-semibold text-slate-900">{y.ad}</span>
                        <span className="block text-xs text-slate-600">{y.aciklama}</span>
                        <span className="block text-xs mt-0.5">
                          {kilitli
                            ? "Yalnızca Yönetici rolünde."
                            : fark
                              ? isaret
                                ? "Standarda eklendi."
                                : "Standarttan çıkarıldı."
                              : varsayilan
                                ? "Rolün standart yetkisi."
                                : "Rolde yok."}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="button" onClick={() => kaydet(false)} disabled={mesgul || !degisti} className="btn-blue disabled:opacity-50">
              Yetkileri Kaydet
            </button>
            <button type="button" onClick={() => kaydet(true)} disabled={mesgul || !ozelVarMi(kullanici)} className="btn-red disabled:opacity-50">
              Rol Varsayılanına Dön
            </button>
            {bilgi && <span className="text-sm text-slate-700">{bilgi}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
