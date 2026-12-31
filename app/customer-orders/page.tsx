"use client";

import { useContext, useEffect, useState } from "react";
import { ListeModuContext } from "@/components/ListeModuContext";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { bekleyenSacBagla, terminiYay } from "@/lib/mail-kaydet";
import { siparisinProjeleri } from "@/lib/proje-siparis";
import { birimleriSenkronla, uretimeAl, uretimeAlindiMi, imalatNoGecerliMi, imalatNoSerisi, kullanilanNumaralar } from "@/lib/uretime-al";

type CustomerOrder = {
  id: string;
  siparis_no?: string;
  is_emri_no?: string | null;
  toplam_kg?: number | string | null;
  ulke?: string | null;
  ms?: string | null;
  sac_kesim_talep_tarihi?: string | null;
  tedarik_termin_tarihi?: string | null;
  proje_parca_kodu?: string | null;
  plan_baslama_tarihi?: string | null;
  plan_bitis_tarihi?: string | null;
  kg_notu?: string | null;
  siyah_sac_kg?: number | string | null;
  hardox_kg?: number | string | null;
  mc700_strenx_kg?: number | string | null;
  aluminyum_kg?: number | string | null;
  crni_kg?: number | string | null;
  diger_kg?: number | string | null;
  talasli_imalat_kg?: number | string | null;
  musteri: string;
  proje_adi?: string;
  urun_tipi?: string;
  adet?: number;
  siparis_tarihi?: string;
  termin_tarihi?: string;
  aciklama?: string;
  durum?: string;
};

type SelectItem = {
  id: string;
  name: string;
  active?: boolean;
};

const KG_ALANLARI = [
  ["siyah_sac_kg", "Siyah Sac KG"],
  ["mc700_strenx_kg", "MC700 / Strenx KG"],
  ["hardox_kg", "Hardox KG"],
  ["crni_kg", "CrNi (Paslanmaz) KG"],
  ["aluminyum_kg", "Alüminyum KG"],
  ["diger_kg", "Diğer KG"],
  ["talasli_imalat_kg", "Talaşlı İmalat KG"],
] as const;

const emptyForm = {
  is_emri_no: "",
  toplam_kg: "",
  siyah_sac_kg: "",
  mc700_strenx_kg: "",
  hardox_kg: "",
  crni_kg: "",
  aluminyum_kg: "",
  diger_kg: "",
  talasli_imalat_kg: "",
  kg_notu: "",
  sac_kesim_talep_tarihi: "",
  tedarik_termin_tarihi: "",
  proje_parca_kodu: "",
  plan_baslama_tarihi: "",
  plan_bitis_tarihi: "",
  siparis_no: "",
  ulke: "",
  ms: "",
  musteri: "",
  proje_adi: "",
  urun_tipi: "",
  adet: 1,
  siparis_tarihi: "",
  termin_tarihi: "",
  aciklama: "",
  durum: "Aktif",
};

export default function CustomerOrdersPage() {
  const listeModu = useContext(ListeModuContext);
  const sonKayitModu = listeModu === "son10";
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [customers, setCustomers] = useState<SelectItem[]>([]);
  const [productTypes, setProductTypes] = useState<SelectItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [birimSayilari, setBirimSayilari] = useState<Record<string, { bekleyen: number; alinan: number }>>({});

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    await Promise.all([loadOrders(), loadCustomers(), loadProductTypes()]);
  }

  async function loadCustomers() {
    const { data, error } = await supabase
      .from("customer_list")
      .select("*")
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      alert("Müşteri listesi alınamadı: " + error.message);
      return;
    }

    setCustomers(data || []);
  }

  async function loadProductTypes() {
    const { data, error } = await supabase
      .from("product_types")
      .select("*")
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      alert("Ürün tipleri alınamadı: " + error.message);
      return;
    }

    setProductTypes(data || []);
  }

  async function loadOrders() {
    setLoading(true);

    const birimIstegi = Promise.resolve(supabase.from("production_tracking").select("customer_order_id, uretim_durumu"));
    const { data, error } = await supabase
      .from("customer_orders")
      .select("*")
      .order("siparis_tarihi", { ascending: false, nullsFirst: false })
      .order("siparis_no", { ascending: false });

    if (error) {
      alert("Müşteri siparişleri alınamadı: " + error.message);
      setLoading(false);
      return;
    }

    setOrders(data || []);
    const { data: birimler } = await birimIstegi;
    const sayi: Record<string, { bekleyen: number; alinan: number }> = {};
    (birimler || []).forEach((b: any) => {
      const k = String(b.customer_order_id || "");
      if (!k) return;
      sayi[k] = sayi[k] || { bekleyen: 0, alinan: 0 };
      if (uretimeAlindiMi(b.uretim_durumu)) sayi[k].alinan++;
      else sayi[k].bekleyen++;
    });
    setBirimSayilari(sayi);
    setLoading(false);
  }

  const sayi = (v: unknown) => (String(v ?? "").trim() === "" ? null : Number(String(v).replace(",", ".")));

  async function saveOrder() {
    const isEmri = form.is_emri_no.trim();
    let siparisNo = form.siparis_no.trim();
    if (!siparisNo && isEmri) siparisNo = isEmri;
    if (!siparisNo) return alert("Sipariş no (imalat başlangıç no) ya da iş emri no giriniz.");
    if (!form.musteri.trim()) return alert("Müşteri seçiniz.");
    if (!form.urun_tipi.trim()) return alert("Ürün tipi seçiniz.");
    const adet = Number(form.adet) || 0;
    if (adet < 1) return alert("Adet en az 1 olmalıdır.");

    // Mükerrer kontrolü: iş emri no + proje, sipariş no
    const sorgu = (kolon: string, deger: string) => {
      const q = supabase.from("customer_orders").select("id, proje_adi, adet").eq(kolon, deger);
      return editingId ? q.neq("id", editingId) : q;
    };
    if (isEmri) {
      const { data: ayni } = await sorgu("is_emri_no", isEmri);
      const cakisan = (ayni || []).find((o: any) => String(o.proje_adi || "").trim().toLowerCase() === form.proje_adi.trim().toLowerCase() && Number(o.adet) === adet);
      if (cakisan) return alert("Bu iş emri numarası, proje ve adetle zaten bir sipariş var. Mevcut kaydı düzenleyin.");
    }
    {
      const { data: ayni } = await sorgu("siparis_no", siparisNo);
      if ((ayni || []).length > 0) return alert("Bu sipariş numarası başka bir kayıtta zaten var.");
    }

    // Ağırlık: malzeme toplamı ile toplam kg uyumu
    const kgDegerleri: Record<string, number | null> = {};
    KG_ALANLARI.forEach(([k]) => (kgDegerleri[k] = sayi((form as any)[k])));
    const malzemeToplam = KG_ALANLARI.filter(([k]) => k !== "talasli_imalat_kg").reduce((t, [k]) => t + (kgDegerleri[k] || 0), 0);
    let toplamKg = sayi(form.toplam_kg);
    if (toplamKg === null && malzemeToplam > 0) toplamKg = Math.round(malzemeToplam * 100) / 100;
    if (toplamKg !== null && malzemeToplam > 0 && Math.abs(toplamKg - malzemeToplam) > 1) {
      const devam = confirm(
        `Uyarı: Toplam KG (${toplamKg.toLocaleString("tr-TR")}) ile malzeme toplamı (${malzemeToplam.toLocaleString("tr-TR")}) tutmuyor. Yine de kaydedilsin mi?`
      );
      if (!devam) return;
    }
    if (toplamKg === null && malzemeToplam === 0 && !confirm("Ağırlık girilmedi. Ağırlıksız kaydedilsin mi? (Raporlarda 'ağırlık eksik' görünür)")) return;

    const payload: Record<string, unknown> = {
      is_emri_no: isEmri || null,
      siparis_no: siparisNo,
      musteri: form.musteri,
      ulke: form.ulke.trim() || null,
      ms: form.ms || null,
      proje_adi: form.proje_adi || "",
      urun_tipi: form.urun_tipi || "",
      adet,
      siparis_tarihi: form.siparis_tarihi || null,
      termin_tarihi: form.termin_tarihi || null,
      aciklama: form.aciklama || "",
      durum: form.durum || "Aktif",
      toplam_kg: toplamKg,
      kg_notu: form.kg_notu.trim() || null,
      sac_kesim_talep_tarihi: form.sac_kesim_talep_tarihi || null,
      tedarik_termin_tarihi: form.tedarik_termin_tarihi || null,
      proje_parca_kodu: form.proje_parca_kodu.trim() || null,
      plan_baslama_tarihi: form.plan_baslama_tarihi || null,
      plan_bitis_tarihi: form.plan_bitis_tarihi || null,
      ...kgDegerleri,
    };

    let orderId = editingId;
    if (editingId) {
      const { error } = await supabase.from("customer_orders").update(payload).eq("id", editingId);
      if (error) return alert("Güncelleme hatası: " + error.message);
    } else {
      // İmalat numaraları başka kayıtta kullanılıyorsa sipariş açılmadan uyar
      if (imalatNoGecerliMi(siparisNo)) {
        const seri = imalatNoSerisi(siparisNo, adet) || [];
        const cakisan = await kullanilanNumaralar(seri);
        if (cakisan.length) return alert("Bu imalat numaraları başka kayıtta kullanılıyor: " + cakisan.join(", "));
      }
      const { data, error } = await supabase.from("customer_orders").insert(payload).select("id");
      if (error) return alert("Kayıt hatası: " + error.message);
      orderId = (data && data[0] && data[0].id) || null;
    }
    // Mailden gelip bu siparişi bekleyen sac siparişi varsa bağlanır.
    if (orderId) { const sac = [...(await terminiYay(orderId, form.termin_tarihi)), ...(await bekleyenSacBagla(orderId))]; if (sac.length) alert(sac.join("\n")); }

    // Üretim kayıtları proje siparişi girilince oluşur. Zaten üretim kaydı ya da projesi olan siparişte adet eşitlenir.
    const { data: varOlan } = orderId
      ? await supabase.from("production_tracking").select("id").eq("customer_order_id", orderId).limit(1)
      : { data: [] };
    const proje = orderId ? await siparisinProjeleri(orderId) : { veri: [] };
    if (orderId && !(varOlan || []).length && !proje.veri.length) {
      alert(`${editingId ? "Müşteri siparişi güncellendi." : "Sipariş kaydedildi."} Sıradaki adım: Veri Girişi > Proje Siparişi. Proje siparişi girilince üretime düşer.`);
    } else if (orderId) {
      const hata = await birimleriSenkronla({ id: orderId, adet, siparis_no: siparisNo });
      if (hata) alert("Sipariş kaydedildi ancak üretim kayıtları güncellenemedi: " + hata);
      else alert(editingId ? "Müşteri siparişi güncellendi." : `Sipariş kaydedildi. ${adet} üretim kaydı 'Beklemede' olarak oluşturuldu; üretime almak için "Üretime Al" düğmesini kullanın.`);
    }

    cancelEdit();
    loadOrders();
  }

  async function siparisiUretimeAl(order: CustomerOrder) {
    const sonuc = await uretimeAl(order.id);
    alert(sonuc.mesaj);
    loadOrders();
  }

  function startEdit(order: CustomerOrder) {
    setEditingId(order.id);
    const t = (v: unknown) => (v === null || v === undefined ? "" : String(v));
    setForm({
      is_emri_no: order.is_emri_no || "",
      toplam_kg: t(order.toplam_kg),
      siyah_sac_kg: t(order.siyah_sac_kg),
      mc700_strenx_kg: t(order.mc700_strenx_kg),
      hardox_kg: t(order.hardox_kg),
      crni_kg: t(order.crni_kg),
      aluminyum_kg: t(order.aluminyum_kg),
      diger_kg: t(order.diger_kg),
      talasli_imalat_kg: t(order.talasli_imalat_kg),
      kg_notu: order.kg_notu || "",
      sac_kesim_talep_tarihi: order.sac_kesim_talep_tarihi || "",
      tedarik_termin_tarihi: order.tedarik_termin_tarihi || "",
      proje_parca_kodu: order.proje_parca_kodu || "",
      plan_baslama_tarihi: order.plan_baslama_tarihi || "",
      plan_bitis_tarihi: order.plan_bitis_tarihi || "",
      siparis_no: order.siparis_no || "",
      musteri: order.musteri || "",
      ulke: order.ulke || "",
      ms: order.ms || "",
      proje_adi: order.proje_adi || "",
      urun_tipi: order.urun_tipi || "",
      adet: Number(order.adet) || 1,
      siparis_tarihi: order.siparis_tarihi || "",
      termin_tarihi: order.termin_tarihi || "",
      aciklama: order.aciklama || "",
      durum: order.durum || "Aktif",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function deleteOrder(id: string) {
    const { data: bagliUretim } = await supabase
      .from("production_tracking")
      .select("id, uretim_durumu")
      .eq("customer_order_id", id);
    const birimler = (bagliUretim || []) as { id: string; uretim_durumu: string | null }[];
    const alinan = birimler.filter((b) => uretimeAlindiMi(b.uretim_durumu)).length;
    if (alinan > 0) {
      return alert(
        `Bu siparişin ${alinan} aracı üretime alınmış. Siparişi silmek bu kayıtları ve aşamalarını da siler. Önce Üretim > Üretim Projeleri'nden ilgili kayıtları silin.`
      );
    }
    // Üretime alınmamış (Beklemede) kayıtlar üretim listelerinde silinemediği için siparişle birlikte silinir.
    if (
      !confirm(
        birimler.length
          ? `Bu siparişin ${birimler.length} aracı Beklemede, üretime alınmamış. Sipariş ve bekleyen kayıtlar birlikte silinsin mi?`
          : "Bu müşteri siparişini silmek istiyor musunuz?"
      )
    )
      return;
    if (birimler.length) {
      const { error: birimHata } = await supabase
        .from("production_tracking")
        .delete()
        .in("id", birimler.map((b) => b.id));
      if (birimHata) return alert("Silme hatası: " + birimHata.message);
    }

    const { error } = await supabase
      .from("customer_orders")
      .delete()
      .eq("id", id);

    if (error) return alert("Silme hatası: " + error.message);

    if (editingId === id) cancelEdit();

    loadOrders();
  }

  const filteredOrders = orders.filter((order) => {
    const text = `
      ${order.siparis_no || ""}
      ${order.is_emri_no || ""}
      ${order.musteri || ""}
      ${order.ulke || ""}
      ${order.proje_adi || ""}
      ${order.urun_tipi || ""}
      ${order.aciklama || ""}
    `.toLowerCase();

    return text.includes(search.toLowerCase());
  });

  // Veri Girişi sekmesinde yalnızca en son girilen 10 kayıt gösterilir (liste zaten yeniden eskiye sıralı).
  const gosterilenOrders = sonKayitModu ? filteredOrders.slice(0, 10) : filteredOrders;

  function exportExcel() {
    const rows = filteredOrders.map((o) => ({
      "Sipariş No": o.siparis_no || "",
      "İş Emri No": o.is_emri_no || "",
      Müşteri: o.musteri || "",
      Ülke: o.ulke || "",
      "M/S": o.ms || "",
      Proje: o.proje_adi || "",
      "Ürün Tipi": o.urun_tipi || "",
      Adet: o.adet || 1,
      "Toplam KG": o.toplam_kg ?? "",
      "Sipariş Tarihi": o.siparis_tarihi || "",
      Termin: o.termin_tarihi || "",
      "Sac Kesim Talep": o.sac_kesim_talep_tarihi || "",
      "Tedarik Termin": o.tedarik_termin_tarihi || "",
      "Planlanan Başlama": o.plan_baslama_tarihi || "",
      "Planlanan Bitiş": o.plan_bitis_tarihi || "",
      "Proje Parça Kodu": o.proje_parca_kodu || "",
      Durum: o.durum || "",
      Açıklama: o.aciklama || "",
    }));

    const header = Object.keys(rows[0] || {});
    const csv = [
      header.join(";"),
      ...rows.map((r: any) => header.map((h) => `"${r[h] || ""}"`).join(";")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "musteri-siparisleri.xls";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Müşteri Siparişleri
            </h1>
            <p className="text-slate-500">
              Müşteri ve ürün tipini ayarlardan gelen listeden seçerek sipariş oluşturun.
            </p>
          </div>

          <div data-yaz="veri_yaz" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              {editingId ? "Müşteri Siparişi Düzenle" : "Yeni Müşteri Siparişi"}
            </h2>
            <p className="mb-3 text-sm text-slate-600">
              Müşteri veya ürün tipi listede yoksa önce <a href="/settings" className="font-semibold text-blue-700 underline">Ayarlar</a> sayfasındaki Müşteri Listesi / Ürün Tipleri bölümüne ekleyin, sonra siparişi açın.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                value={form.is_emri_no}
                onChange={(e) => setForm({ ...form, is_emri_no: e.target.value })}
                placeholder="İş Emri No (örn. STR260400)"
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <input
                value={form.siparis_no}
                onChange={(e) => setForm({ ...form, siparis_no: e.target.value })}
                placeholder="Başlangıç İmalat No (boşsa iş emri no)"
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <select
                value={form.musteri}
                onChange={(e) => setForm({ ...form, musteri: e.target.value })}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option value="">Müşteri seçiniz</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <input
                value={form.ulke}
                onChange={(e) => setForm({ ...form, ulke: e.target.value })}
                placeholder="Ülke"
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <select
                value={form.ms}
                onChange={(e) => setForm({ ...form, ms: e.target.value })}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option value="">M/S (belirtilmedi)</option>
                <option value="M">M (müşteri siparişi)</option>
                <option value="S">S (stok)</option>
              </select>

              <input
                value={form.proje_adi}
                onChange={(e) => setForm({ ...form, proje_adi: e.target.value })}
                placeholder="Proje Adı"
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <select
                value={form.urun_tipi}
                onChange={(e) => setForm({ ...form, urun_tipi: e.target.value })}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option value="">Ürün tipi seçiniz</option>
                {productTypes.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                value={form.adet}
                onChange={(e) => setForm({ ...form, adet: Number(e.target.value) })}
                placeholder="Adet"
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <label className="text-xs text-slate-600">
                Sipariş tarihi
                <input
                  type="date"
                  value={form.siparis_tarihi}
                  onChange={(e) =>
                    setForm({ ...form, siparis_tarihi: e.target.value })
                  }
                  className="mt-1 w-full border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
                />
              </label>

              <label className="text-xs text-slate-600">
                Termin (teslim) tarihi
                <input
                  type="date"
                  value={form.termin_tarihi}
                  onChange={(e) =>
                    setForm({ ...form, termin_tarihi: e.target.value })
                  }
                  className="mt-1 w-full border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
                />
              </label>

              <label className="text-xs text-slate-600">
                Durum
                <select
                  value={form.durum}
                  onChange={(e) => setForm({ ...form, durum: e.target.value })}
                  className="mt-1 w-full border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
                >
                  <option>Aktif</option>
                  <option>Pasif</option>
                  <option>İptal</option>
                </select>
              </label>

              <div className="md:col-span-4 border-t border-slate-200 pt-3 mt-1">
                <p className="text-sm font-semibold text-slate-700 mb-2">Ağırlık ve malzeme (kg) — Excel'deki tüm alanlar; raporlar bu kayıttan beslenir</p>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600">Toplam KG
                    <input type="number" step="0.01" value={form.toplam_kg} onChange={(e) => setForm({ ...form, toplam_kg: e.target.value })} placeholder="Boşsa malzeme toplamı" className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                  {KG_ALANLARI.map(([k, ad]) => (
                    <label key={k} className="text-xs text-slate-600">{ad}
                      <input type="number" step="0.01" value={(form as any)[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                    </label>
                  ))}
                  <label className="text-xs text-slate-600 md:col-span-4">Kg notu
                    <input value={form.kg_notu} onChange={(e) => setForm({ ...form, kg_notu: e.target.value })} placeholder="Ağırlıkla ilgili not (kaynak, revize vb.)" className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                </div>
              </div>

              <div className="md:col-span-4 border-t border-slate-200 pt-3 mt-1">
                <p className="text-sm font-semibold text-slate-700 mb-2">Planlama</p>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600">Sac kesim talep tarihi
                    <input type="date" value={form.sac_kesim_talep_tarihi} onChange={(e) => setForm({ ...form, sac_kesim_talep_tarihi: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                  <label className="text-xs text-slate-600">Planlanan tedarik termin
                    <input type="date" value={form.tedarik_termin_tarihi} onChange={(e) => setForm({ ...form, tedarik_termin_tarihi: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                  <label className="text-xs text-slate-600">Planlanan proje başlama
                    <input type="date" value={form.plan_baslama_tarihi} onChange={(e) => setForm({ ...form, plan_baslama_tarihi: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                  <label className="text-xs text-slate-600">Planlanan proje bitiş
                    <input type="date" value={form.plan_bitis_tarihi} onChange={(e) => setForm({ ...form, plan_bitis_tarihi: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                  <label className="text-xs text-slate-600">Proje parça kodu
                    <input value={form.proje_parca_kodu} onChange={(e) => setForm({ ...form, proje_parca_kodu: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900" />
                  </label>
                </div>
              </div>

              <textarea
                value={form.aciklama}
                onChange={(e) => setForm({ ...form, aciklama: e.target.value })}
                placeholder="Açıklama"
                rows={2}
                className="md:col-span-3 border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <div className="flex gap-2">
                <button data-yaz="veri_yaz"
                  onClick={saveOrder}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white rounded-xl px-4 py-3 font-semibold"
                >
                  {editingId ? "Güncelle" : "Kaydet"}
                </button>

                {editingId && (
                  <button data-yaz="veri_yaz"
                    onClick={cancelEdit}
                    className="flex-1 bg-slate-500 hover:bg-slate-600 text-white rounded-xl px-4 py-3 font-semibold"
                  >
                    Vazgeç
                  </button>
                )}
              </div>
            </div>

            {(customers.length === 0 || productTypes.length === 0) && (
              <div className="mt-4 bg-yellow-50 border border-yellow-300 text-yellow-800 rounded-xl p-4 text-sm">
                Müşteri veya ürün tipi listesi boş görünüyor. Ayarlar sayfasından
                müşteri ve ürün tipi ekleyin.
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ara..."
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <button
                onClick={loadAll}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Yenile
              </button>

              <button data-yaz="disa_aktar"
                onClick={exportExcel}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Excel'e Aktar
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table
                {...(sonKayitModu ? { "data-tf-skip": "1" } : { "data-tf-page": "15" })}
                className="w-full text-sm min-w-[1250px]"
              >
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-2 py-1.5 text-left">Başlangıç No</th>
                    <th className="px-2 py-1.5 text-left">İş Emri No</th>
                    <th className="px-2 py-1.5 text-left">Müşteri</th>
                    <th className="px-2 py-1.5 text-left">Ülke</th>
                    <th className="px-2 py-1.5 text-left">M/S</th>
                    <th className="px-2 py-1.5 text-left">Proje</th>
                    <th className="px-2 py-1.5 text-left">Ürün Tipi</th>
                    <th className="px-2 py-1.5 text-left">Adet</th>
                    <th className="px-2 py-1.5 text-left">Toplam KG</th>
                    <th className="px-2 py-1.5 text-left">Sipariş Tarihi</th>
                    <th className="px-2 py-1.5 text-left">Termin</th>
                    <th className="px-2 py-1.5 text-left">Planlama</th>
                    <th className="px-2 py-1.5 text-left">Üretim</th>
                    <th className="px-2 py-1.5 text-left">Durum</th>
                    <th className="px-2 py-1.5 text-left">Açıklama</th>
                    <th className="px-2 py-1.5 text-left">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {gosterilenOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-2 py-1.5 font-medium text-slate-900">
                        {order.siparis_no || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.is_emri_no || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.musteri || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">{order.ulke || "-"}</td>
                      <td className="px-2 py-1.5 text-slate-700">{order.ms || "-"}</td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.proje_adi || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.urun_tipi || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.adet || 1}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">
                        {order.toplam_kg != null && order.toplam_kg !== ""
                          ? Number(order.toplam_kg).toLocaleString("tr-TR", { maximumFractionDigits: 2 })
                          : "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.siparis_tarihi || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700">
                        {order.termin_tarihi || "-"}
                      </td>
                      <td className="px-2 py-1.5 text-slate-600 text-xs leading-snug whitespace-nowrap">
                        {order.sac_kesim_talep_tarihi && <div>Sac talep: {order.sac_kesim_talep_tarihi}</div>}
                        {order.tedarik_termin_tarihi && <div>Tedarik: {order.tedarik_termin_tarihi}</div>}
                        {(order.plan_baslama_tarihi || order.plan_bitis_tarihi) && (
                          <div>Plan: {order.plan_baslama_tarihi || "?"} → {order.plan_bitis_tarihi || "?"}</div>
                        )}
                        {order.proje_parca_kodu && <div>Parça: {order.proje_parca_kodu}</div>}
                        {order.kg_notu && <div className="text-amber-700" title={order.kg_notu}>Kg notu var</div>}
                        {!order.sac_kesim_talep_tarihi && !order.tedarik_termin_tarihi && !order.plan_baslama_tarihi && !order.plan_bitis_tarihi && !order.proje_parca_kodu && !order.kg_notu && "-"}
                      </td>
                      <td className="px-2 py-1.5 text-xs whitespace-nowrap">
                        {birimSayilari[order.id] ? (
                          <>
                            {birimSayilari[order.id].bekleyen > 0 && <div className="text-slate-600">{birimSayilari[order.id].bekleyen} beklemede</div>}
                            {birimSayilari[order.id].alinan > 0 && <div className="text-emerald-700">{birimSayilari[order.id].alinan} üretime alındı</div>}
                          </>
                        ) : (
                          <span className="text-slate-400">proje bekliyor</span>
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">
                          {order.durum || "Aktif"}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 max-w-[240px] truncate" title={order.aciklama || ""}>
                        {order.aciklama || "-"}
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex gap-1 whitespace-nowrap">
                          <button data-yaz="veri_yaz"
                            onClick={() => startEdit(order)}
                            className="bg-amber-500 hover:bg-amber-600 text-white rounded-md px-2 py-1 text-xs font-semibold"
                          >
                            Düzenle
                          </button>
                          {(birimSayilari[order.id]?.bekleyen || 0) > 0 && (
                            <button data-yaz="veri_yaz"
                              onClick={() => siparisiUretimeAl(order)}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-md px-2 py-1 text-xs font-semibold"
                            >
                              Üretime Al ({birimSayilari[order.id].bekleyen})
                            </button>
                          )}
                          <button data-yaz="veri_yaz"
                            onClick={() => deleteOrder(order.id)}
                            className="bg-red-600 hover:bg-red-700 text-white rounded-md px-2 py-1 text-xs font-semibold"
                          >
                            Sil
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {gosterilenOrders.length === 0 && (
                    <tr>
                      <td
                        colSpan={12}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Kayıt bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-3 py-2 text-sm text-slate-500 border-t">
              {sonKayitModu ? (
                <>
                  Son girilen {gosterilenOrders.length} kayıt gösteriliyor (toplam {filteredOrders.length}).{" "}
                  <a href="/kayitlar#musteri-siparisleri" className="text-blue-600 font-semibold hover:underline">
                    Tüm kayıtları Kayıtlar sayfasında gör →
                  </a>
                </>
              ) : (
                <>Toplam {filteredOrders.length} kayıt.</>
              )}
            </div>
          </div>

          {loading && (
            <p className="text-slate-500 text-sm">Veriler yükleniyor...</p>
          )}
        </div>
      </section>
    </main>
  );
}