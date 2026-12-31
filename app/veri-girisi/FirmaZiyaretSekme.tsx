"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSession } from "next-auth/react";
import Sidebar from "@/components/Sidebar";
import KisiSecici from "@/components/KisiSecici";
import { supabase } from "@/lib/supabase";
import { exportXlsx, fileStamp } from "@/lib/export";
import { ekIcerik, ekSil, ekYukle, ekleriGetir, resimKucult, resimMi, ziyaretiSil, type Ek } from "@/lib/ziyaret-dosya-istemci";
import {
  ZIYARET_DURUMLARI,
  ZIYARET_GRUPLARI,
  ZIYARET_TURLERI,
  esc,
  kisilerAyir,
  kisilerBirlestir,
  kisiSatirlari,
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

const ICERIK_ALANLARI: (keyof Ziyaret)[] = [
  "firma_adi", "ziyaret_amaci", "ziyaret_yeri", "firma_yetkilisi", "yetkili_unvani", "yetkili_telefon",
  "yetkili_mail", "katilanlar", "gorusme_ozeti", "alinan_kararlar", "aksiyonlar",
];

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
  const [taslakMi, setTaslakMi] = useState(false);
  const [ekler, setEkler] = useState<Ek[]>([]);
  const [ekYukleniyor, setEkYukleniyor] = useState(false);
  const [taslakDurum, setTaslakDurum] = useState("");
  const [ekSayilari, setEkSayilari] = useState<Record<string, number>>({});
  const [onizle, setOnizle] = useState<{ z: Kayit; html: string } | null>(null);
  const [waDosyalar, setWaDosyalar] = useState<File[]>([]);
  const [waSecili, setWaSecili] = useState<boolean[]>([]);
  const [waMetin, setWaMetin] = useState(true);
  const [waBilgi, setWaBilgi] = useState("");
  const waOnizleme = useMemo(() => waDosyalar.map((f) => URL.createObjectURL(f)), [waDosyalar]);
  useEffect(() => () => waOnizleme.forEach((u) => URL.revokeObjectURL(u)), [waOnizleme]);
  const sonKayit = useRef("");
  const olusturuyor = useRef<Promise<string> | null>(null);

  const [ara, setAra] = useState("");
  const [durumSuz, setDurumSuz] = useState("Tümü");
  const [turSuz, setTurSuz] = useState("Tümü");
  const [bas, setBas] = useState("");
  const [bit, setBit] = useState("");

  const [mail, setMail] = useState<{ z: Kayit; to: string; cc: string; konu: string; not: string; foto: boolean } | null>(null);
  const [wa, setWa] = useState<{ z: Kayit; tel: string } | null>(null);
  const [gonderiyor, setGonderiyor] = useState(false);

  async function yukle(sessiz = false) {
    if (!sessiz) setYukleniyor(true);
    const { data, error } = await supabase
      .from("firma_ziyaretleri")
      .select("*")
      .order("ziyaret_tarihi", { ascending: false, nullsFirst: false })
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
    const ek = await supabase.from("firma_ziyaret_dosyalari").select("ziyaret_id");
    const sayi: Record<string, number> = {};
    ((ek.data || []) as { ziyaret_id: string }[]).forEach((x) => (sayi[x.ziyaret_id] = (sayi[x.ziyaret_id] || 0) + 1));
    setEkSayilari(sayi);
    if (sessiz) return;
    const f = await supabase.from("customer_list").select("name").eq("active", true).order("name", { ascending: true });
    setFirmalar(((f.data || []) as { name: string }[]).map((x) => x.name).filter(Boolean));
    setYukleniyor(false);
  }

  useEffect(() => {
    yukle();
    getSession().then((s: any) => setKullanici(String(s?.user?.name || s?.user?.email || "")));
  }, []);

  function kisiYaz(liste: { ad: string; unvan: string }[]) {
    setForm((f) => ({ ...f, ...kisilerBirlestir(liste.length ? liste : [{ ad: "", unvan: "" }]) }));
  }
  function kisiDegistir(i: number, yeni: { ad: string; unvan: string }) {
    const l = kisilerAyir(form);
    l[i] = yeni;
    kisiYaz(l);
  }
  function kisiEkle() {
    kisiYaz([...kisilerAyir(form), { ad: "", unvan: "" }]);
  }
  function kisiSil(i: number) {
    kisiYaz(kisilerAyir(form).filter((_, j) => j !== i));
  }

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

  function formVeri(taslak: boolean) {
    const temiz: Record<string, unknown> = {};
    Object.entries(form).forEach(([k, v]) => {
      if (["id", "created_at", "olusturan", "taslak"].includes(k)) return;
      temiz[k] = v === "" ? null : v;
    });
    Object.assign(temiz, kisilerBirlestir(kisilerAyir(form), true));
    temiz.firma_adi = form.firma_adi.trim() || (taslak ? "(Firma yazılmadı)" : "");
    temiz.taslak = taslak;
    return temiz;
  }

  /** Yarım kalan formu taslak olarak kaydeder; ilk seferde kayıt açar ve kimliğini döndürür. */
  async function taslakKaydet(): Promise<string> {
    if (duzenlenen) {
      if (!taslakMi) return duzenlenen; // kesinleşmiş kayıt otomatik değiştirilmez
      const { error } = await supabase.from("firma_ziyaretleri").update(formVeri(true)).eq("id", duzenlenen);
      if (!error) {
        sonKayit.current = JSON.stringify(form);
        setTaslakDurum("Taslak kaydedildi " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
      }
      return duzenlenen;
    }
    if (olusturuyor.current) return olusturuyor.current;
    olusturuyor.current = (async () => {
      const { data, error } = await supabase
        .from("firma_ziyaretleri")
        .insert([{ ...formVeri(true), olusturan: kullanici || null }])
        .select("id")
        .single();
      olusturuyor.current = null;
      if (error || !data) {
        setTaslakDurum("Taslak kaydedilemedi");
        return "";
      }
      sonKayit.current = JSON.stringify(form);
      setDuzenlenen(data.id);
      setTaslakMi(true);
      setTaslakDurum("Taslak kaydedildi " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
      return data.id as string;
    })();
    return olusturuyor.current;
  }

  // Yazarken 2 sn durunca taslak otomatik kaydedilir (yalnız yeni veya taslak kayıtlarda).
  useEffect(() => {
    if (duzenlenen && !taslakMi) return;
    if (!ICERIK_ALANLARI.some((k) => String(form[k] ?? "").trim())) return;
    if (JSON.stringify(form) === sonKayit.current) return;
    const t = setTimeout(() => {
      taslakKaydet().then(() => yukle(true));
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, duzenlenen, taslakMi]);

  async function kaydet() {
    if (!form.firma_adi.trim()) return alert("Firma adı zorunludur.");
    if (!form.ziyaret_tarihi) return alert("Ziyaret tarihi zorunludur.");
    setKaydediyor(true);
    if (olusturuyor.current) await olusturuyor.current;
    const temiz = formVeri(false);
    let hataMesaji = "";
    if (duzenlenen) {
      if (taslakMi) temiz.ziyaret_no = form.ziyaret_no?.trim() || yeniNo();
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
    formuSifirla();
    await yukle();
  }

  function formuSifirla() {
    setForm({ ...BOS, ziyaret_tarihi: new Date().toISOString().slice(0, 10) });
    setDuzenlenen(null);
    setTaslakMi(false);
    setEkler([]);
    setTaslakDurum("");
    sonKayit.current = "";
  }

  async function ekleriYenile(id: string) {
    setEkler(await ekleriGetir(id));
  }

  async function dosyalarSecildi(dosyalar: File[]) {
    if (dosyalar.length === 0) return;
    setEkYukleniyor(true);
    const id = await taslakKaydet();
    if (!id) {
      setEkYukleniyor(false);
      return alert("Dosya eklemek için önce ziyaret taslağı kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.");
    }
    const hatalar: string[] = [];
    for (const f of dosyalar) {
      const r = await ekYukle(id, f);
      if (r.hata) hatalar.push(`${f.name}: ${r.hata}`);
    }
    await ekleriYenile(id);
    await yukle(true);
    setEkYukleniyor(false);
    if (hatalar.length) alert("Bazı dosyalar eklenemedi:\n" + hatalar.join("\n"));
  }

  async function ekiSil(e: Ek) {
    if (!confirm(`"${e.dosya_adi}" kalıcı olarak silinsin mi? Depodan da kaldırılır, geri alınamaz.`)) return;
    const h = await ekSil(e.id);
    if (h) return alert("Silinemedi: " + h);
    setEkler((l) => l.filter((x) => x.id !== e.id));
  }

  async function taslagiSil() {
    if (!duzenlenen) return formuSifirla();
    if (!confirm("Bu taslak ve eklenen tüm fotoğraf/belgeler kalıcı olarak silinsin mi? Geri alınamaz.")) return;
    const h = await ziyaretiSil(duzenlenen);
    if (h) return alert("Silinemedi: " + h);
    formuSifirla();
    await yukle();
  }

  function duzenle(z: Kayit) {
    const kopya: Record<string, unknown> = {};
    Object.entries(z).forEach(([k, v]) => (kopya[k] = v ?? ""));
    setForm(kopya as unknown as Ziyaret);
    sonKayit.current = JSON.stringify(kopya);
    setDuzenlenen(z.id);
    setTaslakMi(!!z.taslak);
    setTaslakDurum("");
    setEkler([]);
    ekleriYenile(z.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function vazgec() {
    formuSifirla();
  }

  async function sil(z: Kayit) {
    if (!confirm(`${z.firma_adi} (${tarihTr(z.ziyaret_tarihi)}) ziyaret kaydı ve tüm ekleri kalıcı olarak silinsin mi? Geri alınamaz.`)) return;
    const h = await ziyaretiSil(z.id);
    if (h) return alert("Silinemedi: " + h);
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

  const raporListesi = useMemo(() => suzulmus.filter((z) => !z.taslak), [suzulmus]);
  const taslaklar = useMemo(() => liste.filter((z) => z.taslak), [liste]);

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
      foto: true,
    });
  }

  async function mailGonder() {
    if (!mail) return;
    if (!mail.to.trim()) return alert("En az bir alıcı mail adresi yazın.");
    setGonderiyor(true);
    // Fotoğraflar küçültülüp mailin içine gömülür (toplam ~2,5 MB'a kadar); sığmayanlar ve belgeler ad olarak listelenir.
    const tumEkler = await ekleriGetir(mail.z.id);
    const mailEkleri: Ek[] = [];
    const gomulu: { name: string; contentType: string; contentBytes: string; contentId: string }[] = [];
    let toplam = 0;
    for (const e of tumEkler) {
      if (mail.foto && resimMi(e)) {
        const ic = await ekIcerik(e.id);
        if (ic) {
          const k = await resimKucult(ic.base64, ic.tur, 1000, 0.75);
          if (toplam + k.bytes <= 2.5 * 1024 * 1024) {
            toplam += k.bytes;
            const cid = `ek${gomulu.length + 1}`;
            gomulu.push({ name: e.dosya_adi.replace(/\.\w+$/, "") + ".jpg", contentType: "image/jpeg", contentBytes: k.base64, contentId: cid });
            mailEkleri.push({ ...e, url: "cid:" + cid });
            continue;
          }
        }
      }
      mailEkleri.push({ ...e, url: undefined });
    }
    const govde =
      (mail.not.trim() ? `<p>${esc(mail.not).replace(/\n/g, "<br>")}</p>` : "") +
      `<div style="font-family:Arial,sans-serif;font-size:13px"><style>table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eef2f7}.kutu{border:1px solid #cbd5e1;padding:7px 9px}h2{font-size:14px;margin:14px 0 4px}</style>${ziyaretGovde(mail.z, mailEkleri, true, "word")}</div>`;
    try {
      const res = await fetch("/api/send-mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: mail.to, cc: mail.cc, subject: mail.konu, body: govde, attachments: gomulu }),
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

  async function waAc(z: Kayit) {
    setWa({ z, tel: z.yetkili_telefon || "" });
    setWaDosyalar([]);
    setWaSecili([]);
    setWaMetin(true);
    setWaBilgi("");
    // Fotoğraflar önceden hazırlanır; paylaşım düğmesine basılınca hemen kullanılır.
    const dosyalar: File[] = [];
    for (const e of await ekleriGetir(z.id)) {
      if (!resimMi(e)) continue;
      const ic = await ekIcerik(e.id);
      if (!ic) continue;
      const k = await resimKucult(ic.base64, ic.tur, 1200, 0.8);
      dosyalar.push(new File([k.blob], e.dosya_adi.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
    }
    setWaDosyalar(dosyalar);
    setWaSecili(dosyalar.map(() => true));
  }

  const waSeciliDosya = waDosyalar.filter((_, i) => waSecili[i]);
  // Paylaşım menüsü yalnız telefon/tablette kullanılır. Windows/Mac'te tarayıcı program seçtirir; orada pano yöntemi sunulur.
  const telefonMu =
    typeof navigator !== "undefined" &&
    (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1));
  const waPaylasabilir =
    telefonMu &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    (waSeciliDosya.length === 0 || (typeof navigator.canShare === "function" && navigator.canShare({ files: waSeciliDosya })));
  const waSecimVar = waMetin || waSeciliDosya.length > 0;

  /** Telefon: seçilen yazı ve/veya fotoğrafları paylaşım menüsünden WhatsApp'a gönderir. */
  function waPaylas() {
    if (!wa || !waSecimVar) return;
    navigator
      .share({
        ...(waSeciliDosya.length ? { files: waSeciliDosya } : {}),
        ...(waMetin ? { text: ziyaretWhatsappMetni(wa.z) } : {}),
      })
      .catch(() => {
        /* kullanıcı vazgeçti */
      });
  }

  function waGonder() {
    if (!wa) return;
    const no = whatsappNumara(wa.tel);
    if (wa.tel.trim() && !no) return alert("Telefon numarası anlaşılamadı. Örnek: 0532 123 45 67");
    const metin = waMetin ? `?text=${encodeURIComponent(ziyaretWhatsappMetni(wa.z))}` : "";
    window.open(`https://wa.me/${no}${metin}`, "_blank");
  }

  async function waYaziKopyala() {
    if (!wa) return;
    try {
      await navigator.clipboard.writeText(ziyaretWhatsappMetni(wa.z));
      setWaBilgi("Yazı kopyalandı. WhatsApp'ta sohbeti açıp Ctrl+V ile yapıştırın.");
    } catch {
      setWaBilgi("Yazı kopyalanamadı. Kutudaki metni elle seçip kopyalayın.");
    }
  }

  /** Bilgisayar: fotoğrafı panoya koyar; WhatsApp Web'de sohbete Ctrl+V ile yapıştırılır. */
  async function waFotoKopyala(i: number) {
    try {
      const bmp = await createImageBitmap(waDosyalar[i]);
      const cv = document.createElement("canvas");
      cv.width = bmp.width;
      cv.height = bmp.height;
      cv.getContext("2d")?.drawImage(bmp, 0, 0);
      const png: Blob | null = await new Promise((r) => cv.toBlob(r, "image/png"));
      if (!png) throw new Error("png");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setWaBilgi(`${i + 1}. fotoğraf kopyalandı. WhatsApp'ta sohbeti açıp Ctrl+V ile yapıştırın.`);
    } catch {
      setWaBilgi("Bu tarayıcı fotoğrafı panoya kopyalayamadı. 'Seçili fotoğrafları indir' ile kaydedip WhatsApp'a sürükleyin.");
    }
  }

  function waFotolariIndir() {
    waSeciliDosya.forEach((f, i) => {
      setTimeout(() => {
        const u = URL.createObjectURL(f);
        const a = document.createElement("a");
        a.href = u;
        a.download = f.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 3000);
      }, i * 300);
    });
  }

  async function onizleAc(z: Kayit) {
    const ekler = await ekleriGetir(z.id);
    setOnizle({ z, html: ziyaretGovde(z, ekler, true) });
  }

  function excel() {
    exportXlsx(
      [
        {
          name: "Firma Ziyaretleri",
          rows: raporListesi.map((z) => ({
            "Ziyaret No": z.ziyaret_no || "",
            Tarih: tarihTr(z.ziyaret_tarihi),
            Firma: z.firma_adi,
            Tür: z.ziyaret_turu || "",
            Durum: z.durum || "",
            "Görüşülen": kisiSatirlari(z).join("; "),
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
            {taslaklar.length > 0 && !duzenlenen && (
              <div className="mt-3 rounded-lg bg-sky-50 border border-sky-300 text-sky-900 text-sm px-3 py-2">
                <b>Yarım kalan {taslaklar.length} taslağınız var.</b>
                <div className="mt-1 flex flex-wrap gap-2">
                  {taslaklar.map((z) => (
                    <button key={z.id} onClick={() => duzenle(z)} className="px-2 py-1 rounded bg-white border border-sky-400 text-xs">
                      Devam et: {z.firma_adi} ({tarihTr(z.ziyaret_tarihi)})
                    </button>
                  ))}
                </div>
              </div>
            )}
            {hata && <p className="mt-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm px-3 py-2">{hata}</p>}
          </div>

          <div data-yaz="veri_yaz" className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {duzenlenen ? (taslakMi ? "Taslak ziyaret" : "Ziyareti düzenle") : "Yeni ziyaret"}
                {taslakDurum && <span className="ml-3 text-xs font-normal text-slate-500">{taslakDurum}</span>}
              </h2>
              {duzenlenen && (
                <button onClick={vazgec} className="text-sm text-slate-600 underline">
                  {taslakMi ? "Taslağı kapat (kayıtlı kalır)" : "Düzenlemeden vazgeç"}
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

              <div className="md:col-span-3">
                <label className={ETIKET}>Görüşülen kişiler (firmadan)</label>
                <div className="space-y-2">
                  {kisilerAyir(form).map((k, i, tum) => (
                    <div key={i} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2">
                      <input className={KUTU} placeholder="Ad soyad" value={k.ad} onChange={(e) => kisiDegistir(i, { ...k, ad: e.target.value })} />
                      <input className={KUTU} placeholder="Unvanı" value={k.unvan} onChange={(e) => kisiDegistir(i, { ...k, unvan: e.target.value })} />
                      <button type="button" onClick={() => kisiSil(i)} disabled={tum.length === 1 && !k.ad && !k.unvan} className="px-3 py-2 rounded-lg border border-red-300 text-red-700 text-sm disabled:opacity-40">
                        Kaldır
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={kisiEkle} className="mt-2 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold">
                  + Kişi ekle
                </button>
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

            <div className="mt-5">
              <label className={ETIKET}>Fotoğraf ve belgeler</label>
              <p className="text-xs text-slate-500 mb-2">
                Fotoğraflar otomatik küçültülür. Belgeler (PDF, Word, Excel, PowerPoint, metin) dosya başına en fazla 4 MB. Ekleyince ziyaret taslak olarak kaydedilir.
              </p>
              <div className="flex flex-wrap gap-2 mb-3">
                <label className={`${DUGME} bg-slate-700 hover:bg-slate-800 cursor-pointer`}>
                  Dosya seç
                  <input type="file" multiple className="hidden" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" onChange={(e) => { const secilen = Array.from(e.target.files || []); e.target.value = ""; dosyalarSecildi(secilen); }} />
                </label>
                <label className={`${DUGME} bg-slate-700 hover:bg-slate-800 cursor-pointer`}>
                  Fotoğraf çek
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const secilen = Array.from(e.target.files || []); e.target.value = ""; dosyalarSecildi(secilen); }} />
                </label>
                {ekYukleniyor && <span className="text-sm text-slate-600 self-center">Yükleniyor...</span>}
              </div>
              {ekler.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {ekler.map((e) => (
                    <div key={e.id} className="border border-slate-200 rounded-lg p-2 text-xs">
                      {resimMi(e) && e.url ? (
                        <a href={e.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={e.url} alt={e.dosya_adi} className="w-full h-24 object-cover rounded" />
                        </a>
                      ) : (
                        <a href={e.url} target="_blank" rel="noreferrer" className="block h-24 flex items-center justify-center bg-slate-50 rounded text-slate-600 underline break-all p-1">
                          📄 Aç
                        </a>
                      )}
                      <div className="mt-1 break-all">{e.dosya_adi}</div>
                      <button data-yaz="veri_yaz" onClick={() => ekiSil(e)} className="mt-1 text-red-700 underline">Sil</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={kaydet} disabled={kaydediyor} className={`${DUGME} bg-blue-700 hover:bg-blue-800 disabled:opacity-60`}>
                {kaydediyor ? "Kaydediliyor..." : duzenlenen && !taslakMi ? "Değişiklikleri kaydet" : "Ziyareti kaydet"}
              </button>
              {taslakMi && (
                <button onClick={taslagiSil} className={`${DUGME} bg-red-700 hover:bg-red-800`}>
                  Taslağı sil
                </button>
              )}
              {!duzenlenen && (
                <button onClick={formuSifirla} className={`${DUGME} bg-slate-500 hover:bg-slate-600`}>
                  Formu temizle
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold">Ziyaret kayıtları ({suzulmus.length}{taslaklar.length ? `, ${taslaklar.length} taslak` : ""})</h2>
              <div className="flex flex-wrap gap-2">
                <button data-yaz="disa_aktar" onClick={() => raporPdf(raporListesi, raporNotu)} className={`${DUGME} bg-rose-600 hover:bg-rose-700`}>
                  Rapor (PDF)
                </button>
                <button data-yaz="disa_aktar" onClick={() => raporWord(raporListesi, raporNotu)} className={`${DUGME} bg-indigo-600 hover:bg-indigo-700`}>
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
                      <th>Ekler</th>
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
                        <td>{z.taslak ? <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-xs font-semibold">Taslak</span> : z.durum}</td>
                        <td className="whitespace-pre-line">{kisiSatirlari(z).join("\n")}</td>
                        <td>{z.ziyaret_amaci}</td>
                        <td>{ekSayilari[z.id] ? `📎 ${ekSayilari[z.id]}` : ""}</td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {z.taslak ? (
                              <button data-yaz="veri_yaz" onClick={() => duzenle(z)} className="px-2 py-1 rounded bg-sky-600 text-white text-xs">Devam et{ekSayilari[z.id] ? ` (📎${ekSayilari[z.id]})` : ""}</button>
                            ) : (
                              <>
                            <button onClick={() => onizleAc(z)} className="px-2 py-1 rounded bg-teal-600 text-white text-xs">Göster</button>
                            <button data-yaz="mail_gonder" onClick={() => mailAc(z)} className="px-2 py-1 rounded bg-sky-600 text-white text-xs">Mail</button>
                            <button onClick={() => waAc(z)} className="px-2 py-1 rounded bg-green-600 text-white text-xs">WhatsApp</button>
                            <button data-yaz="disa_aktar" onClick={() => ziyaretPdf(z, ekleriGetir(z.id))} className="px-2 py-1 rounded bg-rose-600 text-white text-xs">PDF</button>
                            <button data-yaz="disa_aktar" onClick={() => ziyaretWord(z, ekleriGetir(z.id))} className="px-2 py-1 rounded bg-indigo-600 text-white text-xs">Word</button>
                            <button data-yaz="veri_yaz" onClick={() => duzenle(z)} className="px-2 py-1 rounded bg-slate-600 text-white text-xs">Düzenle</button>
                              </>
                            )}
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

      {onizle && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 text-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold">{onizle.z.firma_adi} - {tarihTr(onizle.z.ziyaret_tarihi)}</h3>
              <button onClick={() => setOnizle(null)} className={`${DUGME} bg-slate-500`}>Kapat</button>
            </div>
            <style>{`.zv table{border-collapse:collapse;width:100%}.zv th,.zv td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top;font-size:13px}.zv th{background:#eef2f7}.zv h2{font-size:14px;font-weight:700;margin:14px 0 4px}.zv .kutu{border:1px solid #cbd5e1;padding:7px 9px;font-size:13px}.zv .alt{color:#475569;font-size:12px;margin-top:10px}.zv img{max-width:100%}`}</style>
            <div className="zv" dangerouslySetInnerHTML={{ __html: onizle.html }} />
          </div>
        </div>
      )}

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
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={mail.foto} onChange={(e) => setMail({ ...mail, foto: e.target.checked })} /> Fotoğrafları mailin içine ekle
            </label>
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
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-6 space-y-3 text-slate-900">
            <h3 className="text-lg font-bold">WhatsApp ile gönder</h3>
            <div>
              <label className={ETIKET}>Telefon (boş bırakırsanız WhatsApp'ta kişiyi kendiniz seçersiniz)</label>
              <input type="tel" className={KUTU} value={wa.tel} onChange={(e) => setWa({ ...wa, tel: e.target.value })} placeholder="0532 123 45 67" />
            </div>

            <div>
              <p className={ETIKET}>Ne gönderilsin?</p>
              <label className="flex items-center gap-2 text-sm mb-2">
                <input type="checkbox" checked={waMetin} onChange={(e) => setWaMetin(e.target.checked)} /> Ziyaret yazısı
              </label>
              {waDosyalar.length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-3 mb-1 text-sm">
                    <button type="button" onClick={() => setWaSecili(waDosyalar.map(() => true))} className="underline">Tüm fotoğrafları seç</button>
                    <button type="button" onClick={() => setWaSecili(waDosyalar.map(() => false))} className="underline">Hiçbirini seçme</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {waDosyalar.map((f, i) => (
                      <div key={i} className={`border rounded-lg p-1 text-xs ${waSecili[i] ? "border-green-600" : "border-slate-200 opacity-60"}`}>
                        <label className="block cursor-pointer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={waOnizleme[i]} alt="" className="w-full h-20 object-cover rounded" />
                          <span className="flex items-center gap-1 mt-1">
                            <input type="checkbox" checked={!!waSecili[i]} onChange={(e) => setWaSecili((l) => l.map((v, j) => (j === i ? e.target.checked : v)))} /> Fotoğraf {i + 1}
                          </span>
                        </label>
                        {!waPaylasabilir && (
                          <button type="button" onClick={() => waFotoKopyala(i)} className="mt-1 w-full px-1 py-1 rounded bg-slate-100 border border-slate-300">Panoya kopyala</button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">Bu ziyarette fotoğraf yok veya yükleniyor.</p>
              )}
            </div>

            {waMetin && <pre className="whitespace-pre-wrap text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-40 overflow-y-auto">{ziyaretWhatsappMetni(wa.z)}</pre>}

            <p className="text-xs text-slate-600">
              {waPaylasabilir
                ? 'Telefonda "Seçilenleri gönder"e basıp WhatsApp\'ı seçin; yazı ve fotoğraflar birlikte gider.'
                : "Bilgisayarda: 'Yazıyı panoya kopyala' veya bir fotoğrafın altındaki 'Panoya kopyala'ya basın, WhatsApp'ta sohbete Ctrl+V ile yapıştırıp gönderin. Her seferinde bir tane kopyalanır; sırayla tekrarlayın."}
            </p>
            {waBilgi && <p className="text-xs text-green-800 bg-green-50 border border-green-200 rounded p-2">{waBilgi}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={() => setWa(null)} className={`${DUGME} bg-slate-500`}>Vazgeç</button>
              {waPaylasabilir ? (
                <button onClick={waPaylas} disabled={!waSecimVar} className={`${DUGME} bg-green-700 disabled:opacity-50`}>Seçilenleri gönder</button>
              ) : (
                <>
                  {waMetin && (
                    <button onClick={waYaziKopyala} className={`${DUGME} bg-sky-700`}>Yazıyı panoya kopyala</button>
                  )}
                  {waSeciliDosya.length > 0 && (
                    <button onClick={waFotolariIndir} className={`${DUGME} bg-slate-700`}>Seçili fotoğrafları indir</button>
                  )}
                  <button onClick={waGonder} className={`${DUGME} bg-green-600`}>{waMetin ? "WhatsApp'ı aç (yazıyla)" : "WhatsApp'ı aç"}</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
