"use client";

import { useEffect, useMemo, useState } from "react";
import { getSession } from "next-auth/react";
import Sidebar from "@/components/Sidebar";
import KisiSecici from "@/components/KisiSecici";
import { supabase } from "@/lib/supabase";
import { exportXlsx, fileStamp } from "@/lib/export";
import {
  ZIYARET_DURUMLARI,
  ZIYARET_GRUPLARI,
  ZIYARET_TURLERI,
  esc,
  raporPdf,
  raporWord,
  tarihTr,
  whatsappNumara,
  ziyaretGovde,
  ziyaretPdf,
  ziyaretWhatsappMetni,
  ziyaretWord,
  type Ziyaret,
} from "@/lib/ziyaret-cikti";

type Kayit = Ziyaret & { id: string };

const BOS: Ziyaret = {
  ziyaret_no: "",
  firma_adi: "",
  ziyaret_tarihi: new Date().toISOString().slice(0, 10),
  baslangic_saati: "",
  bitis_saati: "",
  ziyaret_turu: "Ürün teslimi",
  ziyaret_yeri: "",
  ziyaret_amaci: "",
  firma_yetkilisi: "",
  yetkili_unvani: "",
  yetkili_telefon: "",
  yetkili_mail: "",
  katilanlar: "",
  gorusme_ozeti: "",
  alinan_kararlar: "",
  aksiyonlar: "",
  sonraki_ziyaret: "",
  durum: "Planlandı",
};

const KUTU = "w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-900 bg-white";
const ETIKET = "block text-sm font-semibold text-slate-700 mb-1";
const DUGME = "px-3 py-2 rounded-lg text-sm font-semibold text-white";

export default function FirmaZiyaretSekme() {
  const [form, setForm] = useState<Ziyaret>({ ...BOS });
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [liste, setListe] = useState<Kayit[]>([]);
  const [firmalar, setFirmalar] = useState<string[]>([]);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [kaydediyor, setKaydediyor] = useState(false);
  const [kullanici, setKullanici] = useState("");

  const [ara, setAra] = useState("");
  const [durumSuz, setDurumSuz] = useState("Tümü");
  const [turSuz, setTurSuz] = useState("Tümü");
  const [bas, setBas] = useState("");
  const [bit, setBit] = useState("");

  const [mail, setMail] = useState<{ z: Kayit; to: string; cc: string; konu: string; not: string } | null>(null);
  const [wa, setWa] = useState<{ z: Kayit; tel: string } | null>(null);
  const [gonderiyor, setGonderiyor] = useState(false);

  async function yukle() {
    setYukleniyor(true);
    const { data, error } = await supabase
      .from("firma_ziyaretleri")
      .select("*")
      .order("ziyaret_tarihi", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) {
      setHata(
        /firma_ziyaretleri|relation|does not exist|schema cache/i.test(error.message)
          ? "Firma ziyareti tablosu henüz oluşturulmamış. Yönetici tabloyu açtıktan sonra bu sekme çalışır."
          : "Ziyaretler alınamadı: " + error.message
      );
      setListe([]);
    } else {
      setHata("");
      setListe((data || []) as Kayit[]);
    }
    const f = await supabase.from("customer_list").select("name").eq("active", true).order("name", { ascending: true });
    setFirmalar(((f.data || []) as { name: string }[]).map((x) => x.name).filter(Boolean));
    setYukleniyor(false);
  }

  useEffect(() => {
    yukle();
    getSession().then((s: any) => setKullanici(String(s?.user?.name || s?.user?.email || "")));
  }, []);

  function alan<K extends keyof Ziyaret>(k: K, v: Ziyaret[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function yeniNo() {
    const yil = new Date().getFullYear();
    const en = liste.reduce((m, z) => {
      const x = /^ZYR-(\d{4})-(\d+)$/.exec(z.ziyaret_no || "");
      return x && Number(x[1]) === yil ? Math.max(m, Number(x[2])) : m;
    }, 0);
    return `ZYR-${yil}-${String(en + 1).padStart(3, "0")}`;
  }

  async function kaydet() {
    if (!form.firma_adi.trim()) return alert("Firma adı zorunludur.");
    if (!form.ziyaret_tarihi) return alert("Ziyaret tarihi zorunludur.");
    setKaydediyor(true);
    const temiz: Record<string, unknown> = {};
    Object.entries(form).forEach(([k, v]) => {
      if (k === "id") return;
      temiz[k] = v === "" ? null : v;
    });
    temiz.firma_adi = form.firma_adi.trim();
    let hataMesaji = "";
    if (duzenlenen) {
      const { error } = await supabase.from("firma_ziyaretleri").update(temiz).eq("id", duzenlenen);
      if (error) hataMesaji = error.message;
    } else {
      temiz.ziyaret_no = form.ziyaret_no?.trim() || yeniNo();
      temiz.olusturan = kullanici || null;
      const { error } = await supabase.from("firma_ziyaretleri").insert([temiz]);
      if (error) hataMesaji = error.message;
    }
    setKaydediyor(false);
    if (hataMesaji) return alert("Kaydedilemedi: " + hataMesaji);
    setForm({ ...BOS, ziyaret_tarihi: new Date().toISOString().slice(0, 10) });
    setDuzenlenen(null);
    await yukle();
  }

  function duzenle(z: Kayit) {
    const kopya: Record<string, unknown> = {};
    Object.entries(z).forEach(([k, v]) => (kopya[k] = v ?? ""));
    setForm(kopya as unknown as Ziyaret);
    setDuzenlenen(z.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function vazgec() {
    setForm({ ...BOS, ziyaret_tarihi: new Date().toISOString().slice(0, 10) });
    setDuzenlenen(null);
  }

  async function sil(z: Kayit) {
    if (!confirm(`${z.firma_adi} (${tarihTr(z.ziyaret_tarihi)}) ziyaret kaydı silinsin mi?`)) return;
    const { error } = await supabase.from("firma_ziyaretleri").delete().eq("id", z.id);
    if (error) return alert("Silinemedi: " + error.message);
    if (duzenlenen === z.id) vazgec();
    await yukle();
  }

  const suzulmus = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase("tr-TR");
    return liste.filter((z) => {
      if (durumSuz !== "Tümü" && z.durum !== durumSuz) return false;
      if (turSuz !== "Tümü" && z.ziyaret_turu !== turSuz) return false;
      if (bas && z.ziyaret_tarihi < bas) return false;
      if (bit && z.ziyaret_tarihi > bit) return false;
      if (!q) return true;
      return [z.firma_adi, z.firma_yetkilisi, z.ziyaret_amaci, z.gorusme_ozeti, z.alinan_kararlar, z.ziyaret_no]
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(q);
    });
  }, [liste, ara, durumSuz, turSuz, bas, bit]);

  const raporNotu = [bas && `Başlangıç ${tarihTr(bas)}`, bit && `Bitiş ${tarihTr(bit)}`, durumSuz !== "Tümü" && durumSuz, turSuz !== "Tümü" && turSuz]
    .filter(Boolean)
    .join(", ");

  function mailAc(z: Kayit) {
    setMail({
      z,
      to: z.yetkili_mail || "",
      cc: "",
      konu: `Firma Ziyaret Raporu - ${z.firma_adi} - ${tarihTr(z.ziyaret_tarihi)}`,
      not: "",
    });
  }

  async function mailGonder() {
    if (!mail) return;
    if (!mail.to.trim()) return alert("En az bir alıcı mail adresi yazın.");
    setGonderiyor(true);
    const govde =
      (mail.not.trim() ? `<p>${esc(mail.not).replace(/\n/g, "<br>")}</p>` : "") +
      `<div style="font-family:Arial,sans-serif;font-size:13px"><style>table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eef2f7}.kutu{border:1px solid #cbd5e1;padding:7px 9px}h2{font-size:14px;margin:14px 0 4px}</style>${ziyaretGovde(mail.z)}</div>`;
    try {
      const res = await fetch("/api/send-mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: mail.to, cc: mail.cc, subject: mail.konu, body: govde }),
      });
      const sonuc = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(sonuc.error || "Mail gönderilemedi.");
      } else {
        alert("Mail gönderildi.");
        setMail(null);
      }
    } finally {
      setGonderiyor(false);
    }
  }

  function waAc(z: Kayit) {
    setWa({ z, tel: z.yetkili_telefon || "" });
  }

  function waGonder() {
    if (!wa) return;
    const metin = encodeURIComponent(ziyaretWhatsappMetni(wa.z));
    const no = whatsappNumara(wa.tel);
    if (wa.tel.trim() && !no) return alert("Telefon numarası anlaşılamadı. Örnek: 0532 123 45 67");
    window.open(`https://wa.me/${no}?text=${metin}`, "_blank");
    setWa(null);
  }

  function excel() {
    exportXlsx(
      [
        {
          name: "Firma Ziyaretleri",
          rows: suzulmus.map((z) => ({
            "Ziyaret No": z.ziyaret_no || "",
            Tarih: tarihTr(z.ziyaret_tarihi),
            Firma: z.firma_adi,
            Tür: z.ziyaret_turu || "",
            Durum: z.durum || "",
            "Görüşülen": z.firma_yetkilisi || "",
            Amaç: z.ziyaret_amaci || "",
            "Görüşme özeti": z.gorusme_ozeti || "",
            "Alınan kararlar": z.alinan_kararlar || "",
            Aksiyonlar: z.aksiyonlar || "",
            "Sonraki ziyaret": tarihTr(z.sonraki_ziyaret),
          })),
        },
      ],
      `firma-ziyaretleri-${fileStamp()}`
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 p-8 overflow-x-hidden">
        <div className="max-w-6xl mx-auto space-y-6 text-slate-900">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h1 className="text-2xl font-bold">Firma Ziyareti</h1>
            <p className="text-slate-600 mt-1">
              Yapılan veya planlanan firma ziyaretlerini kaydedin. Kayıtlı ziyareti mail, WhatsApp, PDF ve Word olarak paylaşabilir, liste raporu alabilirsiniz.
            </p>
            {hata && <p className="mt-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm px-3 py-2">{hata}</p>}
          </div>

          <div data-yaz="veri_yaz" className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{duzenlenen ? "Ziyareti düzenle" : "Yeni ziyaret"}</h2>
              {duzenlenen && (
                <button onClick={vazgec} className="text-sm text-slate-600 underline">
                  Düzenlemeden vazgeç
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className={ETIKET}>Firma adı *</label>
                <input list="firma-listesi" className={KUTU} value={form.firma_adi} onChange={(e) => alan("firma_adi", e.target.value)} placeholder="Listeden seçin veya yeni firma yazın" />
                <datalist id="firma-listesi">
                  {firmalar.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={ETIKET}>Ziyaret no</label>
                <input className={KUTU} value={form.ziyaret_no || ""} onChange={(e) => alan("ziyaret_no", e.target.value)} placeholder={duzenlenen ? "" : "Boş bırakılırsa otomatik verilir"} />
              </div>

              <div>
                <label className={ETIKET}>Ziyaret tarihi *</label>
                <input type="date" className={KUTU} value={form.ziyaret_tarihi} onChange={(e) => alan("ziyaret_tarihi", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Başlangıç saati</label>
                <input type="time" className={KUTU} value={form.baslangic_saati || ""} onChange={(e) => alan("baslangic_saati", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Bitiş saati</label>
                <input type="time" className={KUTU} value={form.bitis_saati || ""} onChange={(e) => alan("bitis_saati", e.target.value)} />
              </div>

              <div>
                <label className={ETIKET}>Ziyaret türü</label>
                <select className={KUTU} value={form.ziyaret_turu || ""} onChange={(e) => alan("ziyaret_turu", e.target.value)}>
                  {form.ziyaret_turu && !ZIYARET_TURLERI.includes(form.ziyaret_turu) && <option>{form.ziyaret_turu}</option>}
                  {ZIYARET_GRUPLARI.map((g) => (
                    <optgroup key={g.grup} label={g.grup}>
                      {g.turler.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className={ETIKET}>Durum</label>
                <select className={KUTU} value={form.durum || ""} onChange={(e) => alan("durum", e.target.value)}>
                  {ZIYARET_DURUMLARI.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={ETIKET}>Ziyaret yeri / adres</label>
                <input className={KUTU} value={form.ziyaret_yeri || ""} onChange={(e) => alan("ziyaret_yeri", e.target.value)} />
              </div>

              <div className="md:col-span-3">
                <label className={ETIKET}>Ziyaret amacı</label>
                <input className={KUTU} value={form.ziyaret_amaci || ""} onChange={(e) => alan("ziyaret_amaci", e.target.value)} placeholder="Örn. Yeni dorse teklifi görüşmesi, teslimat sonrası memnuniyet" />
              </div>

              <div>
                <label className={ETIKET}>Görüşülen kişi (firmadan)</label>
                <input className={KUTU} value={form.firma_yetkilisi || ""} onChange={(e) => alan("firma_yetkilisi", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Unvanı</label>
                <input className={KUTU} value={form.yetkili_unvani || ""} onChange={(e) => alan("yetkili_unvani", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Telefon</label>
                <input type="tel" className={KUTU} value={form.yetkili_telefon || ""} onChange={(e) => alan("yetkili_telefon", e.target.value)} placeholder="0532 123 45 67" />
              </div>
              <div className="md:col-span-2">
                <label className={ETIKET}>E-posta</label>
                <input type="email" className={KUTU} value={form.yetkili_mail || ""} onChange={(e) => alan("yetkili_mail", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Katılanlar (bizden)</label>
                <KisiSecici value={form.katilanlar || ""} onChange={(v) => alan("katilanlar", v)} placeholder="Kişi seçiniz" />
              </div>

              <div className="md:col-span-3">
                <label className={ETIKET}>Görüşme özeti</label>
                <textarea rows={4} className={KUTU} value={form.gorusme_ozeti || ""} onChange={(e) => alan("gorusme_ozeti", e.target.value)} />
              </div>
              <div className="md:col-span-3">
                <label className={ETIKET}>Alınan kararlar</label>
                <textarea rows={3} className={KUTU} value={form.alinan_kararlar || ""} onChange={(e) => alan("alinan_kararlar", e.target.value)} />
              </div>
              <div className="md:col-span-2">
                <label className={ETIKET}>Aksiyonlar (kim, ne, ne zamana kadar)</label>
                <textarea rows={3} className={KUTU} value={form.aksiyonlar || ""} onChange={(e) => alan("aksiyonlar", e.target.value)} />
              </div>
              <div>
                <label className={ETIKET}>Sonraki ziyaret tarihi</label>
                <input type="date" className={KUTU} value={form.sonraki_ziyaret || ""} onChange={(e) => alan("sonraki_ziyaret", e.target.value)} />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={kaydet} disabled={kaydediyor} className={`${DUGME} bg-blue-700 hover:bg-blue-800 disabled:opacity-60`}>
                {kaydediyor ? "Kaydediliyor..." : duzenlenen ? "Değişiklikleri kaydet" : "Ziyareti kaydet"}
              </button>
              {!duzenlenen && (
                <button onClick={() => setForm({ ...BOS, ziyaret_tarihi: new Date().toISOString().slice(0, 10) })} className={`${DUGME} bg-slate-500 hover:bg-slate-600`}>
                  Formu temizle
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold">Ziyaret kayıtları ({suzulmus.length})</h2>
              <div className="flex flex-wrap gap-2">
                <button data-yaz="disa_aktar" onClick={() => raporPdf(suzulmus, raporNotu)} className={`${DUGME} bg-rose-600 hover:bg-rose-700`}>
                  Rapor (PDF)
                </button>
                <button data-yaz="disa_aktar" onClick={() => raporWord(suzulmus, raporNotu)} className={`${DUGME} bg-indigo-600 hover:bg-indigo-700`}>
                  Rapor (Word)
                </button>
                <button data-yaz="disa_aktar" onClick={excel} className={`${DUGME} bg-emerald-700 hover:bg-emerald-800`}>
                  Excel
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
              <input className={KUTU} placeholder="Ara: firma, kişi, konu..." value={ara} onChange={(e) => setAra(e.target.value)} />
              <select className={KUTU} value={durumSuz} onChange={(e) => setDurumSuz(e.target.value)}>
                <option>Tümü</option>
                {ZIYARET_DURUMLARI.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <select className={KUTU} value={turSuz} onChange={(e) => setTurSuz(e.target.value)}>
                <option>Tümü</option>
                {[...new Set(liste.map((z) => z.ziyaret_turu || ""))]
                  .filter((t) => t && !ZIYARET_TURLERI.includes(t))
                  .map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                {ZIYARET_GRUPLARI.map((g) => (
                  <optgroup key={g.grup} label={g.grup}>
                    {g.turler.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input type="date" className={KUTU} value={bas} onChange={(e) => setBas(e.target.value)} title="Başlangıç tarihi" />
              <input type="date" className={KUTU} value={bit} onChange={(e) => setBit(e.target.value)} title="Bitiş tarihi" />
            </div>

            {yukleniyor ? (
              <p className="text-slate-500">Yükleniyor...</p>
            ) : suzulmus.length === 0 ? (
              <p className="text-slate-500">Kayıt yok.</p>
            ) : (
              <div className="erp-table-wrap">
                <table className="erp-table text-sm">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Tarih</th>
                      <th>Firma</th>
                      <th>Tür</th>
                      <th>Durum</th>
                      <th>Görüşülen</th>
                      <th>Amaç</th>
                      <th>İşlemler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suzulmus.map((z) => (
                      <tr key={z.id}>
                        <td>{z.ziyaret_no}</td>
                        <td className="whitespace-nowrap">{tarihTr(z.ziyaret_tarihi)}</td>
                        <td className="font-semibold">{z.firma_adi}</td>
                        <td>{z.ziyaret_turu}</td>
                        <td>{z.durum}</td>
                        <td>{z.firma_yetkilisi}</td>
                        <td>{z.ziyaret_amaci}</td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            <button data-yaz="mail_gonder" onClick={() => mailAc(z)} className="px-2 py-1 rounded bg-sky-600 text-white text-xs">Mail</button>
                            <button onClick={() => waAc(z)} className="px-2 py-1 rounded bg-green-600 text-white text-xs">WhatsApp</button>
                            <button data-yaz="disa_aktar" onClick={() => ziyaretPdf(z)} className="px-2 py-1 rounded bg-rose-600 text-white text-xs">PDF</button>
                            <button data-yaz="disa_aktar" onClick={() => ziyaretWord(z)} className="px-2 py-1 rounded bg-indigo-600 text-white text-xs">Word</button>
                            <button data-yaz="veri_yaz" onClick={() => duzenle(z)} className="px-2 py-1 rounded bg-slate-600 text-white text-xs">Düzenle</button>
                            <button data-yaz="veri_yaz" onClick={() => sil(z)} className="px-2 py-1 rounded bg-red-700 text-white text-xs">Sil</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {mail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 space-y-3 text-slate-900">
            <h3 className="text-lg font-bold">Ziyaret raporunu mail ile gönder</h3>
            <div>
              <label className={ETIKET}>Alıcı (birden fazlaysa ; ile ayırın)</label>
              <input className={KUTU} value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} />
            </div>
            <div>
              <label className={ETIKET}>Bilgi (CC)</label>
              <input className={KUTU} value={mail.cc} onChange={(e) => setMail({ ...mail, cc: e.target.value })} />
            </div>
            <div>
              <label className={ETIKET}>Konu</label>
              <input className={KUTU} value={mail.konu} onChange={(e) => setMail({ ...mail, konu: e.target.value })} />
            </div>
            <div>
              <label className={ETIKET}>Mesajın başına not (isteğe bağlı)</label>
              <textarea rows={3} className={KUTU} value={mail.not} onChange={(e) => setMail({ ...mail, not: e.target.value })} placeholder="Merhaba, ziyaretimizin özeti aşağıdadır." />
            </div>
            <p className="text-xs text-slate-500">Ziyaret formunun tamamı mail gövdesine eklenir. Mail, Microsoft hesabınızdan gider.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setMail(null)} className={`${DUGME} bg-slate-500`}>Vazgeç</button>
              <button onClick={mailGonder} disabled={gonderiyor} className={`${DUGME} bg-sky-600 disabled:opacity-60`}>{gonderiyor ? "Gönderiliyor..." : "Gönder"}</button>
            </div>
          </div>
        </div>
      )}

      {wa && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-3 text-slate-900">
            <h3 className="text-lg font-bold">WhatsApp ile gönder</h3>
            <div>
              <label className={ETIKET}>Telefon (boş bırakırsanız WhatsApp'ta kişiyi kendiniz seçersiniz)</label>
              <input type="tel" className={KUTU} value={wa.tel} onChange={(e) => setWa({ ...wa, tel: e.target.value })} placeholder="0532 123 45 67" />
            </div>
            <pre className="whitespace-pre-wrap text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-56 overflow-y-auto">{ziyaretWhatsappMetni(wa.z)}</pre>
            <div className="flex justify-end gap-2">
              <button onClick={() => setWa(null)} className={`${DUGME} bg-slate-500`}>Vazgeç</button>
              <button onClick={waGonder} className={`${DUGME} bg-green-600`}>WhatsApp'ı aç</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
