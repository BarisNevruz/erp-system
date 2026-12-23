"use client";

import { useContext, useEffect, useState } from "react";
import { ListeModuContext } from "@/components/ListeModuContext";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";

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

const emptyForm = {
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
    setLoading(false);
  }

  async function saveOrder() {
    if (!form.siparis_no.trim()) return alert("Sipariş no zorunludur.");
    if (!form.musteri.trim()) return alert("Müşteri seçiniz.");
    if (!form.urun_tipi.trim()) return alert("Ürün tipi seçiniz.");

    const duplicateQuery = supabase
      .from("customer_orders")
      .select("id")
      .eq("siparis_no", form.siparis_no);

    const { data: duplicate } = editingId
      ? await duplicateQuery.neq("id", editingId).maybeSingle()
      : await duplicateQuery.maybeSingle();

    if (duplicate) {
      alert("Bu sipariş numarası başka bir kayıtta zaten var.");
      return;
    }

    const payload = {
      siparis_no: form.siparis_no,
      musteri: form.musteri,
      ulke: form.ulke.trim() || null,
      ms: form.ms || null,
      proje_adi: form.proje_adi || "",
      urun_tipi: form.urun_tipi || "",
      adet: Number(form.adet) || 1,
      siparis_tarihi: form.siparis_tarihi || null,
      termin_tarihi: form.termin_tarihi || null,
      aciklama: form.aciklama || "",
      durum: form.durum || "Aktif",
    };

    if (editingId) {
      const { error } = await supabase
        .from("customer_orders")
        .update(payload)
        .eq("id", editingId);

      if (error) return alert("Güncelleme hatası: " + error.message);

      alert("Müşteri siparişi güncellendi.");
    } else {
      const { error } = await supabase.from("customer_orders").insert(payload);

      if (error) return alert("Kayıt hatası: " + error.message);

      alert("Müşteri siparişi kaydedildi.");
    }

    cancelEdit();
    loadOrders();
  }

  function startEdit(order: CustomerOrder) {
    setEditingId(order.id);
    setForm({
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

  // Sipariş no'nun sonundaki sayıyı artırarak üretim numaraları üretir: STR260394 x3 -> STR260394, STR260395, STR260396
  function uretimNumaralari(siparisNo: string | undefined, adet: number): string[] | null {
    const m = String(siparisNo || "").trim().match(/^(.*?)(\d+)$/);
    if (!m) return null;
    const onek = m[1];
    const sayi = m[2];
    const baslangic = Number(sayi);
    if (!Number.isFinite(baslangic)) return null;
    return Array.from({ length: adet }, (_, i) => onek + String(baslangic + i).padStart(sayi.length, "0"));
  }

  async function transferToProduction(order: CustomerOrder) {
    const adet = Number(order.adet) || 1;
    const numaralar = uretimNumaralari(order.siparis_no, adet);

    if (!order.siparis_no || !numaralar) {
      alert("Üretime aktarım için sipariş no'nun sonunda bir sayı olmalıdır. Örn: 1001 veya STR260394");
      return;
    }

    const { data: existing } = await supabase
      .from("production_tracking")
      .select("id")
      .eq("customer_order_id", order.id);

    if (existing && existing.length > 0) {
      alert("Bu müşteri siparişi zaten üretime aktarılmış.");
      return;
    }

    // Aynı numara başka bir üretimde varsa çakışma olmasın.
    const { data: cakisan } = await supabase
      .from("production_tracking")
      .select("uretim_no")
      .in("uretim_no", numaralar);
    if (cakisan && cakisan.length > 0) {
      alert("Bu üretim numaraları zaten kullanılıyor: " + cakisan.map((c: any) => c.uretim_no).join(", "));
      return;
    }

    const rows = numaralar.map((no) => ({
      project_id: order.id,
      customer_order_id: order.id,
      uretim_no: no,
      uretim_durumu: "Planlandı",
      uretim_yuzdesi: 0,
      son_asama: "",
      sorumlu: "",
      notlar: "",
      baslama_tarihi: null,
      bitis_tarihi: null,
    }));

    const { error } = await supabase.from("production_tracking").insert(rows);

    if (error) return alert("Üretime aktarım hatası: " + error.message);

    alert(`${adet} adet üretim kaydı oluşturuldu.`);
  }

  async function deleteOrder(id: string) {
    const { data: bagliUretim } = await supabase
      .from("production_tracking")
      .select("id")
      .eq("customer_order_id", id);
    const uretimSayisi = (bagliUretim || []).length;
    if (uretimSayisi > 0) {
      return alert(
        `Bu siparişin ${uretimSayisi} üretim kaydı var. Siparişi silmek bu kayıtları ve aşamalarını da siler. Önce Üretim bölümünden ilgili kayıtları silin.`
      );
    }
    if (!confirm("Bu müşteri siparişini silmek istiyor musunuz?")) return;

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
                value={form.siparis_no}
                onChange={(e) => setForm({ ...form, siparis_no: e.target.value })}
                placeholder="Başlangıç Sipariş No"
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

              <input
                type="date"
                value={form.siparis_tarihi}
                onChange={(e) =>
                  setForm({ ...form, siparis_tarihi: e.target.value })
                }
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <input
                type="date"
                value={form.termin_tarihi}
                onChange={(e) =>
                  setForm({ ...form, termin_tarihi: e.target.value })
                }
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <select
                value={form.durum}
                onChange={(e) => setForm({ ...form, durum: e.target.value })}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option>Aktif</option>
                <option>Pasif</option>
                <option>İptal</option>
              </select>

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
                          <button data-yaz="veri_yaz"
                            onClick={() => transferToProduction(order)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-md px-2 py-1 text-xs font-semibold"
                          >
                            Üretime Aktar
                          </button>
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