"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { yeniUstte } from "@/lib/siralama";
import { uretimeAlindiMi } from "@/lib/uretime-al";
import AsamaDiyagrami from "@/components/AsamaDiyagrami";

type CustomerOrder = {
  siparis_no?: string | null;
  musteri?: string | null;
  proje_adi?: string | null;
  urun_tipi?: string | null;
  termin_tarihi?: string | null;
};

type ProductionItem = {
  id: string;
  uretim_no?: string | null;
  uretim_yuzdesi?: number | null;
  uretim_durumu?: string | null;
  son_asama?: string | null;
  customer_orders?: CustomerOrder | CustomerOrder[] | null;
};

export default function ProductionStagesPage() {
  const [projects, setProjects] = useState<ProductionItem[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    projeleriGetir();
  }, []);

  async function projeleriGetir() {
    setLoading(true);

    const { data, error } = await supabase
      .from("production_tracking")
      .select(`
        id,
        uretim_no,
        uretim_yuzdesi,
        uretim_durumu,
        son_asama,
        customer_orders (
          siparis_no,
          musteri,
          proje_adi,
          urun_tipi,
          termin_tarihi,
          siparis_tarihi
        )
      `)
      .order("uretim_no", { ascending: true });

    if (error) {
      alert("Üretim kayıtları alınamadı: " + error.message);
      setLoading(false);
      return;
    }

    // Aşama girişi yalnızca üretime alınmış kayıtlarla yapılır
    setProjects(yeniUstte(((data || []) as ProductionItem[]).filter((p) => uretimeAlindiMi(p.uretim_durumu)), (p) => (getCustomerOrder(p) as any)?.siparis_tarihi, (p) => p.uretim_no));
    setLoading(false);
  }

  function getCustomerOrder(project: ProductionItem): CustomerOrder | null {
    if (Array.isArray(project.customer_orders)) {
      return project.customer_orders[0] || null;
    }

    return project.customer_orders || null;
  }

  const selectedProduction = useMemo(
    () => projects.find((item) => item.id === selectedProject),
    [projects, selectedProject]
  );

  const selectedOrder = selectedProduction
    ? getCustomerOrder(selectedProduction)
    : null;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-4 md:p-8">
        <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Üretim Aşamaları
          </h1>

          <p className="text-slate-600 mt-2">
            Üretim numarası bazlı aşama takibi yapın.
          </p>

          <div className="mt-6">
            <label className="font-semibold text-slate-900">Üretim No Seç</label>

            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="w-full border border-slate-300 rounded-xl p-3 mt-2 text-slate-900 bg-white"
            >
              <option value="">Üretim no seçiniz</option>

              {projects.map((project) => {
                const order = getCustomerOrder(project);

                return (
                  <option key={project.id} value={project.id}>
                    {project.uretim_no || "-"} - {order?.musteri || "-"} -{" "}
                    {order?.proje_adi || "-"} - {order?.urun_tipi || "-"}
                  </option>
                );
              })}
            </select>

            {loading && (
              <p className="text-sm text-slate-500 mt-2">Veriler yükleniyor...</p>
            )}

            {!loading && projects.length === 0 && (
              <p className="text-sm text-red-600 mt-2">
                Üretime alınmış kayıt yok. Önce proje siparişini girin, sonra siparişi üretime alın.
              </p>
            )}
          </div>

          {selectedProduction && (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-5 gap-3">
              <Info title="Üretim No" value={selectedProduction.uretim_no || "-"} />
              <Info title="Müşteri" value={selectedOrder?.musteri || "-"} />
              <Info title="Proje" value={selectedOrder?.proje_adi || "-"} />
              <Info title="Ürün" value={selectedOrder?.urun_tipi || "-"} />
              <Info title="Termin" value={selectedOrder?.termin_tarihi || "-"} />
            </div>
          )}

          {selectedProject && selectedProduction && (
            <div className="mt-8">
              <AsamaDiyagrami
                key={selectedProject}
                productionId={selectedProject}
                uretimNo={selectedProduction.uretim_no || ""}
                onChanged={projeleriGetir}
              />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function Info({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
      <p className="text-xs text-slate-500">{title}</p>
      <p className="font-semibold text-slate-900 break-words">{value}</p>
    </div>
  );
}