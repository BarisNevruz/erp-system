"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";
import { exportXlsx } from "@/lib/export";
import { useTatiller } from "@/components/TakvimSeridi";
import { mesaiEki, mesaileriGetir } from "@/lib/mesai";
import CalismaAlani from "@/components/CalismaAlani";
import { kisiDegeriniBirlestir } from "@/lib/kisi";
import { calismaAlanlari, calismaHatasi, calismaUyarisi, faaliyetSatiri, isleriGetir, kayitAdamSaat, saatYaz, yapanYaz, type Calisma, type FaaliyetKaydi, type IsSecenek } from "@/lib/calisma";

type ActivityRecord = FaaliyetKaydi;

type WhatsAppContact = {
  id: number | string;
  name: string;
  phone: string;
  active: boolean;
};

type WhatsAppGroup = {
  id: number | string;
  group_name: string;
  link: string;
  active: boolean;
};

export default function ActivityRecordsPage() {
  const [kayitlar, setKayitlar] = useState<ActivityRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState(
    tarihMetni(new Date())
  );

  const [contacts, setContacts] = useState<WhatsAppContact[]>([]);
  const [groups, setGroups] = useState<WhatsAppGroup[]>([]);
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappError, setWhatsappError] = useState("");

  const [selectedContactId, setSelectedContactId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");

  const [tumKayitlariGoster, setTumKayitlariGoster] = useState(false);
  const [arama, setArama] = useState("");
  const [baslangicTarih, setBaslangicTarih] = useState("");
  const [bitisTarih, setBitisTarih] = useState("");
  const [mesai, setMesai] = useState<Map<string, number>>(new Map());
  const { harita: tatiller } = useTatiller();
  const [isler, setIsler] = useState<IsSecenek[]>([]);
  const [duzenlenen, setDuzenlenen] = useState<{ kayit: ActivityRecord; metin: string; tarih: string; calisma: Calisma } | null>(null);

  useEffect(() => {
    veriGetir();
    whatsappListeleriniGetir();
    void isleriGetir().then((r) => (r.hata ? alert("İş listesi alınamadı: " + r.hata) : setIsler(r.veri)));
  }, []);

  async function whatsappListeleriniGetir() {
    setWhatsappLoading(true);
    setWhatsappError("");

    try {
      const [contactResult, groupResult] = await Promise.all([
        supabase
          .from("whatsapp_contacts")
          .select("id, name, phone, active")
          .eq("active", true)
          .order("name", { ascending: true }),
        supabase
          .from("whatsapp_groups")
          .select("id, group_name, link, active")
          .eq("active", true)
          .order("group_name", { ascending: true }),
      ]);

      if (contactResult.error) {
        throw new Error(
          "WhatsApp kişi listesi alınamadı: " + contactResult.error.message
        );
      }

      if (groupResult.error) {
        throw new Error(
          "WhatsApp grup listesi alınamadı: " + groupResult.error.message
        );
      }

      setContacts(contactResult.data ?? []);
      setGroups(groupResult.data ?? []);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "WhatsApp listeleri alınırken bilinmeyen bir hata oluştu.";

      console.error(message, error);
      setContacts([]);
      setGroups([]);
      setWhatsappError(message);
    } finally {
      setWhatsappLoading(false);
    }
  }

  async function veriGetir() {
    // Supabase tek seferde en fazla 1000 satır verir; sayfa sayfa çekerek hepsini al.
    const hepsi: any[] = [];
    for (let bas = 0; bas < 100000; bas += 1000) {
      const { data, error } = await supabase
        .from("daily_activities")
        .select("*")
        .order("activity_date", { ascending: false })
        .order("item_no", { ascending: true })
        .order("id", { ascending: true })
        .range(bas, bas + 999);

      if (error) {
        alert("Veri çekme hatası: " + error.message);
        return;
      }
      const parca = data || [];
      hepsi.push(...parca);
      if (parca.length < 1000) break;
    }

    const m = await mesaileriGetir("faaliyet_id");
    if (m.hata) alert("Fazla mesailer alınamadı: " + m.hata);
    setMesai(m.veri);
    setKayitlar(hepsi);
  }

  const filtreliKayitlar = kayitlar.filter((k) => {
    let tarihUygun = true;

    if (baslangicTarih || bitisTarih) {
      if (baslangicTarih) {
        tarihUygun = tarihUygun && k.activity_date >= baslangicTarih;
      }

      if (bitisTarih) {
        tarihUygun = tarihUygun && k.activity_date <= bitisTarih;
      }
    } else {
      tarihUygun = tumKayitlariGoster
        ? true
        : k.activity_date === selectedDate;
    }

    const aramaUygun =
      `${k.activity_date || ""} ${k.item_no || ""} ${k.activity_text || ""} ${
        k.created_by || ""
      } ${k.uretim_no || ""} ${k.stage_name || ""} ${k.is_kolu || ""} ${(k.worker_names || []).join(" ")}`
        .toLowerCase()
        .includes(arama.toLowerCase());

    return tarihUygun && aramaUygun;
  });

  function excelAktar() {
    if (filtreliKayitlar.length === 0) {
      alert("Excel'e aktarılacak faaliyet kaydı bulunamadı.");
      return;
    }

    const excelData = filtreliKayitlar.map((k, index) => ({
      No: index + 1,
      Tarih: k.activity_date,
      "Madde No": k.item_no,
      Faaliyet: k.activity_text,
      "Üretim No": k.uretim_no || "",
      Aşama: k.stage_name || "",
      "İş Bölümü": k.is_kolu || "",
      Yapanlar: yapanYaz(k),
      "Kişi Başı Saat": k.kisi_saati ? Number(k.kisi_saati) : "",
      "Adam-saat": kayitAdamSaat(k) || "",
      "Fazla mesai (saat)": mesai.get(k.id) || "",
      Kaydeden: k.created_by || "",
    }));

    void exportXlsx([{ name: "Faaliyet Kayıtları", rows: excelData }], "faaliyet_kayitlari");
  }

  function mesajHazirla() {
    const gunlukKayitlar = kayitlar.filter(
      (k) => k.activity_date === selectedDate
    );

    if (gunlukKayitlar.length === 0) {
      alert("Seçilen tarihte kayıt bulunamadı.");
      return null;
    }

    let message = "GÜNLÜK FAALİYET RAPORU\n";
    message += "Tarih: " + selectedDate + "\n";
    message += "--------------------------------\n";

    gunlukKayitlar.forEach((k) => {
      message += faaliyetSatiri(k, mesai.get(k.id)) + "\n";
    });

    message += "--------------------------------\n";
    const toplam = gunlukKayitlar.reduce((t, k) => t + kayitAdamSaat(k), 0);
    if (toplam) message += `Toplam: ${saatYaz(toplam)} adam-saat${mesaiEki(gunlukKayitlar.reduce((t, k) => t + (mesai.get(k.id) || 0), 0))}\n`;
    message += gunlukKayitlar[0]?.created_by || "";

    return message;
  }

  async function kisiyeWhatsappGonder() {
    const message = mesajHazirla();
    if (!message) return;

    const contact = contacts.find((c) => String(c.id) === selectedContactId);

    if (!contact) {
      alert("Lütfen WhatsApp kişisi seçiniz.");
      return;
    }

    const normalizedPhone = contact.phone.replace(/\D/g, "");

    if (!normalizedPhone) {
      alert("Seçilen kişinin telefon numarası geçersiz.");
      return;
    }

    await navigator.clipboard.writeText(message);

    const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
      message
    )}`;

    window.open(url, "_blank");
  }

  async function grubaWhatsappGonder() {
    const message = mesajHazirla();
    if (!message) return;

    const group = groups.find((g) => String(g.id) === selectedGroupId);

    if (!group) {
      alert("Lütfen WhatsApp grubu seçiniz.");
      return;
    }

    await navigator.clipboard.writeText(message);
    window.open(group.link, "_blank");

    alert(
      "Mesaj panoya kopyalandı. Açılan WhatsApp grubuna Ctrl + V ile yapıştırabilirsiniz."
    );
  }

  function duzenle(k: ActivityRecord) {
    setDuzenlenen({ kayit: k, metin: k.activity_text, tarih: k.activity_date, calisma: { production_id: k.production_id || "", stage_name: k.stage_name || "", is_kolu: k.is_kolu || "", sayi: k.kisi_sayisi ? String(k.kisi_sayisi) : "", kisiler: kisiDegeriniBirlestir(k.worker_names || []), saat: k.kisi_saati ? String(k.kisi_saati).replace(".", ",") : "" } });
  }

  async function kayitGuncelle() {
    if (!duzenlenen) return;
    const { kayit, metin, tarih, calisma } = duzenlenen;
    if (!metin.trim()) return alert("Faaliyet boş bırakılamaz.");
    if (!tarih) return alert("Tarih seçin.");
    const h = calismaHatasi(calisma);
    if (h) return alert(h);
    const u = await calismaUyarisi(tarih, [calisma], { alan: "faaliyet_id", id: kayit.id });
    if (u.hata) return alert("Önceki saatler okunamadı: " + u.hata);
    if (u.uyari && !confirm(u.uyari + "\n\nYine de kaydedilsin mi?")) return;
    const alan = calismaAlanlari(calisma, isler);
    const { error } = await supabase.from("daily_activities").update({ activity_text: metin.trim(), activity_date: tarih, ...alan, uretim_no: alan.uretim_no || (calisma.production_id === kayit.production_id ? kayit.uretim_no ?? null : null) }).eq("id", kayit.id);
    if (error) return alert("Güncelleme hatası: " + error.message);
    setDuzenlenen(null);
    veriGetir();
  }

  async function kayitSil(id: string) {
    if (!confirm("Bu faaliyet kaydını silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("daily_activities")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Silme hatası: " + error.message);
      return;
    }

    veriGetir();
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-4 md:p-8 overflow-x-auto">
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-8 mb-6 text-slate-900">
          <h1 className="text-3xl font-bold text-slate-900">
            Günlük Faaliyet Kayıtları
          </h1>

          <p className="text-slate-600 mt-2">
            Faaliyetleri görüntüleyin, filtreleyin, Excel'e aktarın ve günlük
            WhatsApp raporu gönderin.
          </p>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 mb-6 text-slate-900">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div>
              <label className="font-semibold text-slate-800">Tarih Seç</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-800">
                Tüm Kayıtlar
              </label>

              <button
                onClick={() => setTumKayitlariGoster(!tumKayitlariGoster)}
                className={
                  tumKayitlariGoster
                    ? "w-full bg-blue-600 text-white rounded-xl px-4 py-3 mt-2 font-semibold"
                    : "w-full bg-slate-700 text-white rounded-xl px-4 py-3 mt-2 font-semibold"
                }
              >
                {tumKayitlariGoster
                  ? "Tüm Kayıtlar Açık"
                  : "Sadece Seçili Tarih"}
              </button>
            </div>

            <div>
              <label className="font-semibold text-slate-800">
                WhatsApp Kişisi
              </label>
              <select
                value={selectedContactId}
                onChange={(e) => setSelectedContactId(e.target.value)}
                disabled={whatsappLoading || Boolean(whatsappError)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                <option value="">
                  {whatsappLoading
                    ? "Kişiler yükleniyor..."
                    : whatsappError
                      ? "Kişiler yüklenemedi"
                      : contacts.length === 0
                        ? "Kayıtlı aktif kişi yok"
                        : "Kişi seçiniz"}
                </option>
                {contacts.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} - {c.phone}
                  </option>
                ))}
              </select>
            </div>

            <button data-yaz="kisi_gor"
              onClick={kisiyeWhatsappGonder}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold mt-8 px-4 py-3"
            >
              Kişiye Gönder
            </button>

            <div>
              <label className="font-semibold text-slate-800">
                WhatsApp Grubu
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                disabled={whatsappLoading || Boolean(whatsappError)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                <option value="">
                  {whatsappLoading
                    ? "Gruplar yükleniyor..."
                    : whatsappError
                      ? "Gruplar yüklenemedi"
                      : groups.length === 0
                        ? "Kayıtlı aktif grup yok"
                        : "Grup seçiniz"}
                </option>
                {groups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.group_name}
                  </option>
                ))}
              </select>
            </div>

            <button data-yaz="kisi_gor"
              onClick={grubaWhatsappGonder}
              className="bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold mt-8 px-4 py-3"
            >
              Gruba Gönder
            </button>
          </div>

          {whatsappError && (
            <p className="mt-4 text-sm font-semibold text-red-600">
              {whatsappError}
            </p>
          )}
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 mb-6 text-slate-900">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <input
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder="Faaliyet, tarih, madde veya kaydeden ara..."
              className="bg-white border border-slate-300 rounded-xl px-4 py-3"
            />

            <input
              type="date"
              value={baslangicTarih}
              onChange={(e) => setBaslangicTarih(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-4 py-3"
            />

            <input
              type="date"
              value={bitisTarih}
              onChange={(e) => setBitisTarih(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-4 py-3"
            />

            <button data-yaz="disa_aktar"
              onClick={excelAktar}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold px-4 py-3"
            >
              Excel&apos;e Aktar
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={() => {
                setArama("");
                setBaslangicTarih("");
                setBitisTarih("");
              }}
              className="bg-slate-700 hover:bg-slate-800 text-white px-5 py-3 rounded-xl font-bold"
            >
              Filtreleri Temizle
            </button>

            <div className="bg-slate-100 border border-slate-200 px-5 py-3 rounded-xl font-semibold text-slate-700">
              Görünen Kayıt: {filtreliKayitlar.length} · {saatYaz(filtreliKayitlar.reduce((t, k) => t + kayitAdamSaat(k), 0))} adam-saat{mesaiEki(filtreliKayitlar.reduce((t, k) => t + (mesai.get(k.id) || 0), 0))}
            </div>
          </div>
        </div>

        {duzenlenen && (
          <div role="dialog" aria-label="Faaliyeti düzenle" className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4 md:p-10">
            <div className="bg-white border border-slate-300 rounded-2xl p-5 w-full max-w-6xl text-slate-900 shadow-xl min-h-[420px]">
              <h2 className="text-lg font-bold mb-3">Faaliyeti düzenle: Madde {duzenlenen.kayit.item_no}</h2>
              <div className="grid md:grid-cols-[180px_1fr] gap-3 mb-3 text-sm font-semibold">
                <label>Tarih<input type="date" value={duzenlenen.tarih} onChange={(e) => setDuzenlenen({ ...duzenlenen, tarih: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-3 mt-2" /></label>
                <label>Yapılan iş<input value={duzenlenen.metin} onChange={(e) => setDuzenlenen({ ...duzenlenen, metin: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-3 mt-2 font-normal" /></label>
              </div>
              <CalismaAlani deger={duzenlenen.calisma} onChange={(c) => setDuzenlenen({ ...duzenlenen, calisma: c })} isler={isler} tarih={duzenlenen.tarih} tatiller={tatiller} />
              <div className="flex gap-2 mt-4">
                <button onClick={kayitGuncelle} className="bg-blue-600 text-white rounded-xl px-5 py-2.5 font-semibold">Değişikliği kaydet</button>
                <button onClick={() => setDuzenlenen(null)} className="bg-white border border-slate-300 rounded-xl px-5 py-2.5 font-semibold">Vazgeç</button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 erp-table-wrap text-slate-900">
  <table data-tf-page="15" className="erp-table border border-slate-300 text-sm">
            <thead className="bg-slate-800 text-white">
              <tr>
                <th className="border border-slate-300 p-2">Tarih</th>
                <th className="border border-slate-300 p-2">Madde</th>
                <th className="border border-slate-300 p-2">Faaliyet</th>
                <th className="border border-slate-300 p-2">Üretim no</th>
                <th className="border border-slate-300 p-2">Aşama</th>
                <th className="border border-slate-300 p-2">İş bölümü</th>
                <th className="border border-slate-300 p-2">Yapanlar</th>
                <th className="border border-slate-300 p-2">Adam-saat</th>
                <th className="border border-slate-300 p-2">Fazla mesai</th>
                <th className="border border-slate-300 p-2">Kaydeden</th>
                <th className="border border-slate-300 p-2">İşlem</th>
              </tr>
            </thead>

            <tbody>
              {filtreliKayitlar.map((kayit) => (
                <tr key={kayit.id} className="bg-white text-slate-900">
                  <td className="border border-slate-300 p-2 text-center">
                    {kayit.activity_date}
                  </td>

                  <td className="border border-slate-300 p-2 text-center">
                    Madde {kayit.item_no}
                  </td>

                  <td className="border border-slate-300 p-2">
                    {kayit.activity_text}
                  </td>

                  <td className="border border-slate-300 p-2 text-center">{kayit.uretim_no || "-"}</td>
                  <td className="border border-slate-300 p-2">{kayit.stage_name || "-"}</td>
                  <td className="border border-slate-300 p-2">{kayit.is_kolu || "-"}</td>
                  <td className="border border-slate-300 p-2">{yapanYaz(kayit) || "-"}</td>
                  <td className="border border-slate-300 p-2 text-center font-semibold">{kayitAdamSaat(kayit) ? saatYaz(kayitAdamSaat(kayit)) : "-"}</td>
                  <td className="border border-slate-300 p-2 text-center font-semibold text-orange-800">{mesai.get(kayit.id) ? saatYaz(mesai.get(kayit.id)!) : "-"}</td>

                  <td className="border border-slate-300 p-2 text-center">
                    {kayit.created_by || "-"}
                  </td>

                  <td className="border border-slate-300 p-2 text-center">
                    <div className="flex justify-center gap-2">
                      <button data-yaz="uretim_yaz"
                        onClick={() => duzenle(kayit)}
                        className="bg-yellow-500 hover:bg-yellow-600 text-black px-3 py-1 rounded-lg font-semibold"
                      >
                        Düzenle
                      </button>

                      <button data-yaz="uretim_yaz"
                        onClick={() => kayitSil(kayit.id)}
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-lg font-semibold"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtreliKayitlar.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="border border-slate-300 p-4 text-center text-slate-500"
                  >
                    Kayıt bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
