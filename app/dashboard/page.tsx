"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { yeniUstte } from "@/lib/siralama";
import { hepsiniGetir } from "@/lib/calisma";
import Sidebar from "@/components/Sidebar";
import AnaSayfaSekmeleri from "@/components/AnaSayfaSekmeleri";
import { exportXlsx, fileStamp, printRapor, raporTablo } from "@/lib/export";
import { htmlOlarak } from "@/lib/html-uret";
import { sunumIndir } from "@/lib/pptx-sunum";
import { isProductionDone } from "@/lib/production-status";

import { HalkaGrafik, YatayCubuk } from "@/components/Grafikler";

import { useYetki } from "@/lib/yetki-istemci";
type Decision = {
  id: string;
  toplanti_no: string;
  karar: string;
  sorumlu: string;
  birim: string;
  oncelik: string;
  termin_tarihi: string;
  durum: string;
  mail_grubu: string;
  toplanti_tarihi: string;
  created_at: string;
};

type ProjectOrder = {
  id: string;
  proje_siparis_tarihi: string;
  termin_tarihi: string;
  proje_adi: string;
  urun_tipi: string;
  urun_adeti: number;
  siyah_sac_kg: number;
  hardox_kg: number;
  mc700_strenx_kg: number;
  aluminyum_kg: number;
  crni_kg: number;
  talasli_imalat_kg: number;
  toplam_malzeme_kg: number;
  musteri_adi: string;
  tamamlanma_yuzdesi: number;
};

type CustomerOrder = {
  id: string;
  siparis_no: string;
  musteri: string;
  ulke?: string | null;
  proje_adi: string;
  urun_tipi: string;
  adet: number;
  siparis_tarihi: string;
  termin_tarihi: string;
  durum: string;
  toplam_kg?: number | string | null;
  siyah_sac_kg?: number | string | null;
  hardox_kg?: number | string | null;
  mc700_strenx_kg?: number | string | null;
  aluminyum_kg?: number | string | null;
  crni_kg?: number | string | null;
  diger_kg?: number | string | null;
  talasli_imalat_kg?: number | string | null;
  created_at?: string;
};

type ProductionTracking = {
  id: string;
  uretim_no: string;
  siparis_no: string;
  musteri: string;
  proje_adi: string;
  urun_tipi: string;
  durum: string;
  uretim_yuzdesi: number;
  termin_tarihi: string;
  order_id: string;
};

function DashboardContent() {
  const { var: izin } = useYetki();

  const { data: session } = useSession();

  const [role, setRole] = useState("Operatör");
  const [fullName, setFullName] = useState("Kullanıcı");

  const [decisionsAll, setDecisions] = useState<Decision[]>([]);
  // Proje Siparişleri yalnızca malzeme çeşidi grafiği için okunur (Proje Sipariş Kayıtları ile ortak veri).
  const [projectOrdersAll, setProjectOrders] = useState<ProjectOrder[]>([]);
  // Sac mailinde olup hiçbir siparişe ait olmayan (stok vb.) kg: "ürünü belirli olmayan"
  const [saatler, setSaatler] = useState<{ work_date: string; actual_hours: number; fazla_mesai: number }[]>([]);
  const [urunBelirsizKg, setUrunBelirsizKg] = useState(0);
  const [statusBusy, setStatusBusy] = useState<string | null>(null);
  const [statusErr, setStatusErr] = useState("");
  const [customerOrdersAll, setCustomerOrders] = useState<CustomerOrder[]>([]);
  const [productionRowsAll, setProductionRows] = useState<ProductionTracking[]>([]);

  // Yıl / ay süzmesi: boş = hepsi
  const [yearFilter, setYearFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [showAllKpi, setShowAllKpi] = useState(false);
  const chartC = useChartText();

  function ymOf(date?: string) {
    const d = parseDate(date);
    if (!d) return null;
    return { y: String(d.getFullYear()), m: String(d.getMonth() + 1) };
  }

  function inPeriod(date?: string) {
    if (!yearFilter && !monthFilter) return true;
    const ym = ymOf(date);
    if (!ym) return false;
    if (yearFilter && ym.y !== yearFilter) return false;
    if (monthFilter && ym.m !== monthFilter) return false;
    return true;
  }

  const decisions = decisionsAll.filter((d) =>
    inPeriod(d.toplanti_tarihi || d.created_at)
  );
  const projectOrders = projectOrdersAll.filter((p) =>
    inPeriod(p.proje_siparis_tarihi || (p as any).created_at)
  );
  const customerOrders = customerOrdersAll.filter((o) =>
    inPeriod(o.siparis_tarihi)
  );
  const donemSaat = saatler.filter((x) => inPeriod(x.work_date));
  const adamSaatToplam = donemSaat.reduce((t, x) => t + Number(x.actual_hours || 0), 0), mesaiToplam = donemSaat.reduce((t, x) => t + Number(x.fazla_mesai || 0), 0);
  const customerOrderIds = new Set(customerOrders.map((o) => String(o.id)));
  const productionRows = productionRowsAll.filter((p) =>
    customerOrderIds.has(p.order_id)
  );

  const yearOptions = Array.from(
    new Set(
      [
        ...decisionsAll.map((d) => ymOf(d.toplanti_tarihi || d.created_at)?.y),
        ...projectOrdersAll.map((p) => ymOf(p.proje_siparis_tarihi)?.y),
        ...customerOrdersAll.map((o) => ymOf(o.siparis_tarihi)?.y),
      ].filter(Boolean) as string[]
    )
  ).sort((a, b) => Number(b) - Number(a));

  const MONTHS = [
    "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
  ];
  const periodLabel =
    !yearFilter && !monthFilter
      ? "Tüm zamanlar"
      : `${monthFilter ? MONTHS[Number(monthFilter) - 1] + " " : ""}${yearFilter || "(tüm yıllar)"}`;

  useEffect(() => {
    loadProfile();
  }, [session?.user?.email]);

  useEffect(() => {
    loadDashboardData();
    void hepsiniGetir((a, b) => supabase.from("production_assignments").select("id, work_date, actual_hours, fazla_mesai").order("id", { ascending: true }).range(a, b)).then((r) => setSaatler(r.data));
  }, []);

  async function loadProfile() {
    if (!session?.user?.email) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("email", session.user.email)
      .eq("active", true)
      .single();

    if (data) {
      setRole(data.role || "Operatör");
      setFullName(data.full_name || "Kullanıcı");
    }
  }

  async function updateDecisionStatus(id: string, durum: string) {
    setStatusBusy(id);
    setStatusErr("");
    const { error } = await supabase
      .from("meeting_decisions")
      .update({ durum })
      .eq("id", id);
    setStatusBusy(null);
    if (error) {
      setStatusErr("Durum güncellenemedi: " + error.message);
      return;
    }
    setDecisions((prev) => prev.map((d) => (d.id === id ? { ...d, durum } : d)));
  }

  async function loadDashboardData() {
    const [decisionRes, customerRes, productionRes, projectRes, sacRes] =
      await Promise.all([
        supabase
          .from("meeting_decisions")
          .select("*")
          .order("toplanti_tarihi", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false }),

        supabase
          .from("customer_orders")
          .select("*")
          .order("siparis_tarihi", { ascending: false, nullsFirst: false })
          .order("siparis_no", { ascending: false }),

        supabase
          .from("production_tracking")
          .select("*")
          .order("created_at", { ascending: true }),

        supabase.from("project_orders").select("*"),

        supabase.from("sac_siparisleri").select("id,urun_belirsiz_kg"),
      ]);

    setProjectOrders(yeniUstte((projectRes.data || []) as ProjectOrder[], (x: any) => x.proje_siparis_tarihi, (x: any) => x.created_at));
    setUrunBelirsizKg(
      Math.round(((sacRes.data || []) as any[]).reduce((t, x) => t + Number(x.urun_belirsiz_kg || 0), 0))
    );

    setDecisions((decisionRes.data || []).map(mapDecision));
    const orders: CustomerOrder[] = customerRes.data || [];
    const orderById = new Map(orders.map((o) => [String(o.id), o]));

    // production_tracking tablosunda sipariş bilgisi, durum ve termin yok;
    // bunlar bağlı siparişten (customer_order_id / project_id) alınır.
    const production: ProductionTracking[] = (productionRes.data || []).map(
      (p: any) => {
        const orderId = String(p.customer_order_id || p.project_id || "");
        const o = orderById.get(orderId);
        return {
          id: String(p.id),
          uretim_no: p.uretim_no || "",
          siparis_no: o?.siparis_no || "",
          musteri: o?.musteri || "",
          proje_adi: o?.proje_adi || "",
          urun_tipi: o?.urun_tipi || "",
          durum: p.uretim_durumu || "",
          uretim_yuzdesi: Number(p.uretim_yuzdesi || 0),
          termin_tarihi: o?.termin_tarihi || "",
          order_id: orderId,
        };
      }
    );

    setCustomerOrders(orders);
    setProductionRows(yeniUstte(production, (x) => orderById.get(x.order_id || "")?.siparis_tarihi, (x) => x.uretim_no));
  }

  function getText(r: any, keys: string[]) {
  for (const key of keys) {
    const value = r?.[key];

    if (value !== null && value !== undefined && String(value).trim() !== "") {
      return String(value).trim();
    }
  }

  return "";
}

function getDecisionText(r: any) {
  const direct = getText(r, [
    "decision",
    "decision_text",
    "decisionText",
    "karar",
    "karar_metni",
    "kararMetni",
    "karar_aciklama",
    "toplanti_karari",
    "meeting_decision",
    "meetingDecision",
    "description",
    "aciklama",
    "madde",
    "konu",
  ]);

  if (direct) return direct;

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const ignoredKeys = [
    "id",
    "created_at",
    "updated_at",
    "toplanti_no",
    "meeting_no",
    "meetingNo",
    "meeting_date",
    "meetingDate",
    "toplanti_tarihi",
    "deadline",
    "termin",
    "termin_tarihi",
    "due_date",
    "status",
    "durum",
    "priority",
    "oncelik",
    "responsible",
    "sorumlu",
    "department",
    "birim",
    "mail_group",
    "mail_grubu",
    "manager_note",
    "managerNote",
  ];

  const found = Object.entries(r).find(([key, value]) => {
    const text = String(value || "").trim();

    return (
      !ignoredKeys.includes(key) &&
      text.length > 5 &&
      !uuidRegex.test(text) &&
      !/^\d{4}-\d{2}-\d{2}/.test(text)
    );
  });

  return found ? String(found[1]).trim() : "";
}

function mapDecision(r: any): Decision {
  return {
    id: String(r.id || ""),
    toplanti_no: getText(r, ["toplanti_no", "meetingNo", "meeting_no"]),
    karar: getDecisionText(r),
    sorumlu: getText(r, ["responsible", "sorumlu_kisi", "sorumlu"]),
    birim: getText(r, ["department", "birim"]),
    oncelik: getText(r, ["priority", "oncelik"]) || "Normal",
    termin_tarihi: getText(r, [
      "deadline",
      "termin_tarihi",
      "termin",
      "due_date",
      "vade_tarihi",
    ]),
    durum: getText(r, ["status", "durum"]) || "Bekliyor",
    mail_grubu: getText(r, ["mail_group", "mail_grubu"]),
    toplanti_tarihi: getText(r, [
      "meeting_date",
      "meetingDate",
      "toplanti_tarihi",
    ]),
    created_at: getText(r, ["created_at", "createdAt"]),
  };
}

  function todayDate() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function parseDate(date?: string) {
    if (!date) return null;

    const clean = String(date).trim();

    if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
      const d = new Date(clean);
      if (!isNaN(d.getTime())) return d;
    }

    if (/^\d{2}\.\d{2}\.\d{4}$/.test(clean)) {
      const [day, month, year] = clean.split(".");
      const d = new Date(Number(year), Number(month) - 1, Number(day));
      if (!isNaN(d.getTime())) return d;
    }

    const d = new Date(clean);
    if (!isNaN(d.getTime())) return d;

    return null;
  }

  function isLateDate(date?: string, completed?: boolean) {
    if (!date || completed) return false;

    const target = parseDate(date);
    if (!target) return false;

    target.setHours(0, 0, 0, 0);
    return target < todayDate();
  }

  function isApproaching(date?: string, completed?: boolean) {
    if (!date || completed) return false;

    const target = parseDate(date);
    if (!target) return false;

    target.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil(
      (target.getTime() - todayDate().getTime()) / (1000 * 60 * 60 * 24)
    );

    return diffDays >= 0 && diffDays <= 7;
  }

  function normalizeText(value?: string) {
    return String(value || "").trim().toLocaleLowerCase("tr-TR");
  }

  function isDecisionCompleted(d: Decision) {
    const durum = normalizeText(d.durum);
    return durum === "tamamlandı" || durum === "tamamlandi" || durum === "iptal";
  }

  function isDecisionCritical(d: Decision) {
    const oncelik = normalizeText(d.oncelik);
    return oncelik === "kritik";
  }

  function isProjectCompleted(p: ProjectOrder) {
    return Number(p.tamamlanma_yuzdesi || 0) >= 100;
  }

  function isCustomerCompleted(c: CustomerOrder) {
    const durum = normalizeText(c.durum);

    // Üretim kayıtları olan siparişte: tüm üretim kayıtları bittiyse sipariş tamamdır.
    const units = productionRows.filter((p) => p.order_id === String(c.id));
    if (units.length > 0 && units.every(isProductionCompleted)) return true;

    return (
      durum === "sevk edildi" ||
      durum === "sevk" ||
      durum === "tamamlandı" ||
      durum === "tamamlandi"
    );
  }

  function isProductionCompleted(p: ProductionTracking) {
    return isProductionDone(p.durum, p.uretim_yuzdesi);
  }

  const canEdit = izin("karar_yaz");

  function dashboardKpiRows() {
    const d = dashboard;
    return [
      ["Dönem", periodLabel],
      ["Toplam Karar", d.decisionTotal],
      ["Açık Karar", d.decisionOpen],
      ["Tamamlanan Karar", d.decisionCompleted],
      ["Geciken Karar", d.lateDecisions.length],
      ["Müşteri Siparişi", d.totalCustomerOrders],
      ["Müşteri Siparişi Toplam Ürün Adedi", d.totalCustomerQty],
      ["Sevk Edilen / Tamamlanan Sipariş", d.shippedCustomerOrders],
      ["İşlemde Olan Sipariş", d.activeCustomerOrders],
      ["Geciken Sipariş", d.lateCustomerOrders],
      ["Müşteri Siparişleri Toplam KG", Math.round(d.customerKg)],
      ["Üretim Kaydı", d.productionTotal],
      ["Üretimde", d.productionActive],
      ["Tamamlanan / Sevk (Üretim)", d.productionCompleted],
      ["Geciken Üretim", d.productionLate],
      ["Ortalama Üretim %", d.avgProduction],
      ["Adam-saat", adamSaatToplam],
      ["Fazla Mesai (saat)", mesaiToplam],
    ] as (string | number)[][];
  }

  // Ekrandaki grafiklerin tek kaynağı: ekran, Excel, rapor ve sunum aynı listeyi kullanır.
  function ekranGrafikleri() {
    const TOP = 8;
    const withKg = customerKgChart.filter((r) => r.value > 0);
    const kgPie = withKg.slice(0, TOP).map((r) => ({ name: r.name, value: r.value }));
    const rest = withKg.slice(TOP);
    if (rest.length > 0) kgPie.push({ name: `Diğer (${rest.length} müşteri)`, value: rest.reduce((a, r) => a + r.value, 0) });
    return [
      { sayfa: "Müşteri Adet", baslik: "Müşteriye Göre Sipariş Adedi", tur: "pasta" as const, birim: "adet", ad: "Müşteri", deger: "Adet", veri: customerQtyChart },
      ...(ulkeVarMi
        ? [
            { sayfa: "Ülke Adet", baslik: "Ülkeye Göre Sipariş Adedi", tur: "pasta" as const, birim: "adet", ad: "Ülke", deger: "Adet", veri: ulkeQtyChart },
            { sayfa: "Ülke KG", baslik: "Ülkeye Göre Toplam Ağırlık (KG)", tur: "pasta" as const, birim: "kg", ad: "Ülke", deger: "Toplam KG", veri: ulkeKgChart },
          ]
        : []),
      { sayfa: "Ürün Adet", baslik: "Ürün Tipine Göre Adet", tur: "pasta" as const, birim: "adet", ad: "Ürün Tipi", deger: "Adet", veri: productQtyChart },
      { sayfa: "Ürün KG", baslik: "Ürün Tipine Göre Toplam Ağırlık (KG)", tur: "pasta" as const, birim: "kg", ad: "Ürün Tipi", deger: "Toplam KG", veri: productKgPie },
      { sayfa: "Malzeme KG", baslik: "Malzeme Çeşidine Göre Ağırlık (KG)", tur: "cubuk" as const, birim: "kg", ad: "Malzeme Çeşidi", deger: "KG", veri: materialChart },
      { sayfa: "Malzeme Pasta", baslik: "Malzeme Çeşidine Göre Ağırlık Dağılımı", tur: "pasta" as const, birim: "kg", ad: "Malzeme Çeşidi", deger: "KG", veri: materialChart.filter((m) => m.value > 0) },
      { sayfa: "Müşteri KG", baslik: "Müşteriye Göre Toplam Ağırlık (KG)", tur: "pasta" as const, birim: "kg", ad: "Müşteri", deger: "Toplam KG", veri: kgPie },
    ];
  }

  function kpiGruplari() {
    const k = dashboardKpiRows().slice(1);
    const al = (a: number, b: number) => k.slice(a, b).map(([x, y]) => [String(x), y] as [string, string | number]);
    return [
      { baslik: "Kararlar", satirlar: al(0, 4) },
      { baslik: "Müşteri Siparişleri", satirlar: al(4, 10) },
      { baslik: "Üretim", satirlar: al(10, 17) },
    ];
  }

  async function downloadDashboardExcel() {
    const kpi = dashboardKpiRows().map(([k, v]) => ({ Gösterge: k, Değer: v }));
    const grafikSayfalari = ekranGrafikleri().map((g) => ({
      name: g.sayfa,
      rows: g.veri.map((x) => ({ [g.ad]: x.name, [g.deger]: x.value })),
      grafikler: [{ tur: g.tur, baslik: g.baslik, kategori: g.ad, deger: g.deger }],
    }));
    await exportXlsx(
      [
        { name: "Özet", rows: kpi },
        ...grafikSayfalari,
        {
          name: "Müşteri KG (tümü)",
          rows: customerKgChart.map((c) => ({
            Müşteri: c.name,
            "Toplam KG": c.value,
            "Sipariş Sayısı": c.orders,
            "KG Eksik Sipariş": c.missing,
          })),
        },
        {
          name: "Ürün KG (tümü)",
          rows: productKgRows.map((r) => ({
            "Ürün Tipi": r.name,
            "Toplam KG": r.value,
            "Sipariş Sayısı": r.orders,
            "KG Eksik Sipariş": r.missing,
          })),
        },
        {
          name: "Siparişler",
          rows: customerOrders.map((o) => ({
            "Sipariş No": o.siparis_no || "",
            Müşteri: o.musteri || "",
            Proje: o.proje_adi || "",
            "Ürün Tipi": o.urun_tipi || "",
            Adet: o.adet || 0,
            "Toplam KG": o.toplam_kg ?? "",
            "Sipariş Tarihi": o.siparis_tarihi || "",
            Termin: o.termin_tarihi || "",
            Durum: isCustomerCompleted(o) ? "Tamamlandı" : o.durum || "",
          })),
        },
      ],
      `dashboard-${fileStamp()}`
    );
  }

  async function downloadDashboardPdf() {
    const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const kpi = `<div class="kpi">${kpiGruplari()
      .map(
        (g) =>
          `<div class="g"><h3>${esc(g.baslik)}</h3>${g.satirlar
            .map(([k, v]) => `<div class="s"><span>${esc(k)}</span><b>${esc(typeof v === "number" ? v.toLocaleString("tr-TR") : v)}</b></div>`)
            .join("")}</div>`
      )
      .join("")}</div>`;
    const kartlar = ekranGrafikleri()
      .map((g) => {
        const toplam = g.veri.reduce((t, x) => t + x.value, 0);
        const grafik =
          g.tur === "pasta"
            ? htmlOlarak(<HalkaGrafik veri={g.veri} birim={g.birim} renkler={PIE_COLORS} />)
            : htmlOlarak(<YatayCubuk veri={g.veri} birim={g.birim} />);
        const pasta = g.tur === "pasta";
        const baslikSat = pasta ? [g.ad, g.deger, "Pay %"] : [g.ad, g.deger];
        const satirlar = g.veri.map((x) => {
          const sayi = x.value.toLocaleString("tr-TR");
          return pasta
            ? [x.name, sayi, "%" + (toplam > 0 ? (x.value / toplam) * 100 : 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })]
            : [x.name, sayi];
        });
        const yarim = Math.ceil(satirlar.length / 2);
        const tablo =
          satirlar.length > 8
            ? `<div class="iki">${raporTablo(baslikSat, satirlar.slice(0, yarim))}${raporTablo(baslikSat, satirlar.slice(yarim))}</div>`
            : raporTablo(baslikSat, satirlar);
        return `<div class="kart"><h2>${esc(g.baslik)} · Toplam: ${Math.round(toplam).toLocaleString("tr-TR")} ${esc(g.birim)}</h2><div style="max-width:880px;margin:0 auto 10px">${grafik}</div>${tablo}</div>`;
      })
      .join("");
    printRapor("ERP Dashboard Özeti", kpi + kartlar, `Dönem: ${periodLabel}`);
  }

  async function downloadDashboardPptx() {
    const g = ekranGrafikleri();
    await sunumIndir(
      {
        baslik: "ERP Dashboard Özeti",
        donem: periodLabel,
        kpiGruplari: kpiGruplari(),
        pastalar: g.filter((x) => x.tur === "pasta").map((x) => ({ baslik: x.baslik, birim: x.birim, veri: x.veri })),
        cubuklar: g.filter((x) => x.tur === "cubuk").map((x) => ({ baslik: x.baslik, birim: x.birim, veri: x.veri })),
      },
      `dashboard-sunum-${fileStamp()}`
    );
  }

  const dashboard = useMemo(() => {
    const decisionTotal = decisions.length;
    const decisionCompleted = decisions.filter(isDecisionCompleted).length;
    const decisionOpen = decisions.filter((x) => !isDecisionCompleted(x)).length;

    const lateDecisions = decisions.filter((x) =>
      isLateDate(x.termin_tarihi, isDecisionCompleted(x))
    );

    const criticalOrLateDecisions = decisions.filter(
      (x) =>
        isDecisionCritical(x) ||
        isLateDate(x.termin_tarihi, isDecisionCompleted(x))
    );

    const totalCustomerOrders = customerOrders.length;
    const customerKg = customerOrders.reduce(
      (t, x) => t + Number(x.toplam_kg || 0),
      0
    );
    const totalCustomerQty = customerOrders.reduce(
      (t, x) => t + Number(x.adet || 0),
      0
    );

    const shippedCustomerOrders = customerOrders.filter((x) =>
      isCustomerCompleted(x)
    ).length;

    const activeCustomerOrders = customerOrders.filter(
      (x) => !isCustomerCompleted(x)
    ).length;

    const lateCustomerOrders = customerOrders.filter((x) =>
      isLateDate(x.termin_tarihi, isCustomerCompleted(x))
    ).length;

    const totalProjectOrders = projectOrders.length;
    const totalProjectQty = projectOrders.reduce(
      (t, x) => t + Number(x.urun_adeti || 0),
      0
    );

    const lateProjectOrders = projectOrders.filter((x) =>
      isLateDate(x.termin_tarihi, isProjectCompleted(x))
    );

    const approachingProjectOrders = projectOrders.filter((x) =>
      isApproaching(x.termin_tarihi, isProjectCompleted(x))
    );

    const siyahSac = projectOrders.reduce(
      (t, x) => t + Number(x.siyah_sac_kg || 0),
      0
    );

    const hardox = projectOrders.reduce(
      (t, x) => t + Number(x.hardox_kg || 0),
      0
    );

    const mc700 = projectOrders.reduce(
      (t, x) => t + Number(x.mc700_strenx_kg || 0),
      0
    );

    const aluminyum = projectOrders.reduce(
      (t, x) => t + Number(x.aluminyum_kg || 0),
      0
    );

    const crni = projectOrders.reduce(
      (t, x) => t + Number(x.crni_kg || 0),
      0
    );

    const talasli = projectOrders.reduce(
      (t, x) => t + Number(x.talasli_imalat_kg || 0),
      0
    );

    const totalKg =
      siyahSac + hardox + mc700 + aluminyum + crni + talasli;

    const productionTotal = productionRows.length;
    const productionCompleted = productionRows.filter(
      isProductionCompleted
    ).length;

    const productionActive = productionRows.filter(
      (x) => !isProductionCompleted(x)
    ).length;

    const productionLate = productionRows.filter((x) =>
      isLateDate(x.termin_tarihi, isProductionCompleted(x))
    ).length;

    const avgProduction =
      productionRows.length === 0
        ? 0
        : Math.round(
            productionRows.reduce(
              (t, x) => t + Number(x.uretim_yuzdesi || 0),
              0
            ) / productionRows.length
          );

    return {
      decisionTotal,
      decisionCompleted,
      decisionOpen,
      lateDecisions,
      criticalOrLateDecisions,

      totalCustomerOrders,
      customerKg,
      totalCustomerQty,
      shippedCustomerOrders,
      activeCustomerOrders,
      lateCustomerOrders,

      totalProjectOrders,
      totalProjectQty,
      lateProjectOrders,
      approachingProjectOrders,

      siyahSac,
      hardox,
      mc700,
      aluminyum,
      crni,
      talasli,
      totalKg,

      productionTotal,
      productionCompleted,
      productionActive,
      productionLate,
      avgProduction,
    };
  }, [decisions, projectOrders, customerOrders, productionRows]);

  const PIE_COLORS = ["#60a5fa","#4ade80","#f87171","#fbbf24","#a78bfa","#22d3ee","#f472b6","#a3e635","#fb923c","#2dd4bf","#94a3b8"];

  // Siparişleri bir alana göre gruplar; en büyük N grup ayrı, kalanı "Diğer".
  function groupBy(
    field: "musteri" | "urun_tipi" | "ulke",
    value: (o: CustomerOrder) => number,
    top: number
  ) {
    const map = new Map<string, number>();
    customerOrders.forEach((o) => {
      const key = String(o[field] || "").trim() || "(Belirtilmemiş)";
      map.set(key, (map.get(key) || 0) + value(o));
    });
    const all = [...map.entries()]
      .map(([name, v]) => ({ name, value: Math.round(v * 100) / 100 }))
      .sort((a, b) => b.value - a.value);
    if (all.length <= top) return all;
    const head = all.slice(0, top);
    const rest = all.slice(top).reduce((t, x) => t + x.value, 0);
    return [...head, { name: `Diğer (${all.length - top})`, value: rest }];
  }

  function shortName(name: string, max = 26) {
    return name.length > max ? name.slice(0, max - 1) + "…" : name;
  }

  const customerQtyChart = groupBy("musteri", (o) => Number(o.adet || 0), 10);
  const productQtyChart = groupBy("urun_tipi", (o) => Number(o.adet || 0), 10);
  const ulkeQtyChart = groupBy("ulke", (o) => Number(o.adet || 0), 10);
  const ulkeKgChart = groupBy("ulke", (o) => Number(o.toplam_kg || 0), 10).filter((r) => r.value > 0);
  // Ülke bilgisi girilmemişse (henüz Excel aktarılmamış) bu grafikler gösterilmez
  const ulkeVarMi = customerOrders.some((o) => String(o.ulke || "").trim());

  // Ağırlık: KG verisi olmayan müşteriler de 0 kg olarak listelenir.
  const customerKgChart = (() => {
    const map = new Map<string, { kg: number; orders: number; missing: number }>();
    customerOrders.forEach((o) => {
      const key = (o.musteri || "").trim() || "(Belirtilmemiş)";
      const cur = map.get(key) || { kg: 0, orders: 0, missing: 0 };
      const kg = Number(o.toplam_kg || 0);
      cur.kg += kg;
      cur.orders += 1;
      if (!(kg > 0)) cur.missing += 1;
      map.set(key, cur);
    });
    return [...map.entries()]
      .map(([name, v]) => ({
        name,
        value: Math.round(v.kg),
        orders: v.orders,
        missing: v.missing,
      }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "tr"));
  })();

  // Malzeme çeşidine göre ağırlık: müşteri siparişlerinin malzeme dağılımı (Excel/mail aktarımı dahil).
  // Talaşlı imalat müşteri siparişlerinde tutulmadığı için Proje Sipariş Kayıtlarından ayrı dilim olarak eklenir.
  const materialClassified = [
    { name: "Siyah Sac", key: "siyah_sac_kg", color: "#60a5fa" },
    { name: "Hardox", key: "hardox_kg", color: "#fb923c" },
    { name: "MC700 / Strenx", key: "mc700_strenx_kg", color: "#a78bfa" },
    { name: "Alüminyum", key: "aluminyum_kg", color: "#2dd4bf" },
    { name: "CrNi", key: "crni_kg", color: "#f472b6" },
    { name: "Diğer", key: "diger_kg", color: "#94a3b8" },
  ].map((m) => ({
    name: m.name,
    color: m.color,
    value: Math.round(customerOrders.reduce((t, o) => t + Number((o as any)[m.key] || 0), 0)),
  }));
  const materialClassifiedTotal = materialClassified.reduce((t, x) => t + x.value, 0);
  const materialTalasli = Math.round(projectOrders.reduce((t, x) => t + Number(x.talasli_imalat_kg || 0), 0));
  // Müşteri siparişlerinin toplam ağırlığından malzemeye ayrılmış kısım çıkınca kalan: belirsiz ağırlık
  const materialUnspecified = Math.max(
    0,
    Math.round(dashboard.customerKg) - Math.round(materialClassifiedTotal)
  );
  const materialChart = [
    ...materialClassified,
    { name: "Talaşlı İmalat", value: materialTalasli, color: "#fbbf24" },
    { name: "Malzeme belirtilmemiş", value: materialUnspecified, color: "#cbd5e1" },
    { name: "Ürünü belirli olmayan", value: urunBelirsizKg, color: "#e2e8f0" },
  ];
  const materialTotal = materialChart.reduce((t, x) => t + x.value, 0);
  const materialRecordCount = customerOrders.filter((o) =>
    ["siyah_sac_kg", "hardox_kg", "mc700_strenx_kg", "aluminyum_kg", "crni_kg", "diger_kg"].some((k) => Number((o as any)[k] || 0) > 0)
  ).length;

  // Ürün tipine göre ağırlık (KG verisi olmayan siparişler ayrıca sayılır)
  const productKgRows = (() => {
    const map = new Map<string, { kg: number; orders: number; missing: number }>();
    customerOrders.forEach((o) => {
      const key = (o.urun_tipi || "").trim() || "(Belirtilmemiş)";
      const cur = map.get(key) || { kg: 0, orders: 0, missing: 0 };
      const kg = Number(o.toplam_kg || 0);
      cur.kg += kg;
      cur.orders += 1;
      if (!(kg > 0)) cur.missing += 1;
      map.set(key, cur);
    });
    return [...map.entries()]
      .map(([name, v]) => ({ name, value: Math.round(v.kg), orders: v.orders, missing: v.missing }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "tr"));
  })();
  const productKgPie = (() => {
    const withKg = productKgRows.filter((r) => r.value > 0);
    const head = withKg.slice(0, 10);
    const rest = withKg.slice(10).reduce((t, r) => t + r.value, 0);
    return rest > 0
      ? [...head, { name: `Diğer (${withKg.length - 10})`, value: rest, orders: 0, missing: 0 }]
      : head;
  })();

  const ordersWithoutKg = customerOrders.filter(
    (o) => !(Number(o.toplam_kg || 0) > 0)
  ).length;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName={fullName} role={role} />

      <section className="flex-1 p-6 overflow-x-hidden">
        <AnaSayfaSekmeleri />
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <h2 className="text-xl font-bold text-slate-900">ERP Dashboard</h2>
            <p className="text-slate-600 text-sm">
              {session?.user?.email} · <span className="text-blue-700">{role}</span>
            </p>
          </div>
          <p className="text-sm text-slate-600">
            Sistem: <span className="font-bold text-green-600">Aktif</span>
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2 mb-3 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-600 mb-1" htmlFor="dash-year">Yıl</label>
            <select
              id="dash-year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="bg-white text-slate-900 border border-slate-300 rounded-md px-2 py-1 text-sm min-w-[110px]"
            >
              <option value="">Tüm yıllar</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1" htmlFor="dash-month">Ay</label>
            <select
              id="dash-month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="bg-white text-slate-900 border border-slate-300 rounded-md px-2 py-1 text-sm min-w-[120px]"
            >
              <option value="">Tüm aylar</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={String(i + 1)}>{m}</option>
              ))}
            </select>
          </div>
          {(yearFilter || monthFilter) && (
            <button
              type="button"
              onClick={() => { setYearFilter(""); setMonthFilter(""); }}
              className="text-blue-700 underline text-sm pb-1"
            >
              Süzmeyi temizle
            </button>
          )}
          <p className="text-slate-600 text-xs pb-1 flex-1 min-w-[220px]">
            Dönem: <b className="text-slate-900">{periodLabel}</b>. Tüm paneller ve grafikler
            seçilen döneme göre hesaplanır. Tarih alanı: sipariş tarihi
            (kararlarda toplantı tarihi, üretimde bağlı siparişin tarihi, adam-saatte çalışma günü).
          </p>
          <div className="flex gap-2" data-tf-noprint>
            <button type="button" data-yaz="disa_aktar" onClick={downloadDashboardExcel} className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-200 rounded-md px-3 py-1 text-sm font-semibold">
              Excel indir
            </button>
            <button type="button" data-yaz="disa_aktar" onClick={downloadDashboardPdf} className="bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-200 rounded-md px-3 py-1 text-sm font-semibold">
              PDF indir
            </button>
            <button type="button" data-yaz="disa_aktar" onClick={downloadDashboardPptx} className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200 rounded-md px-3 py-1 text-sm font-semibold">
              PowerPoint indir
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 mb-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-3">
            <KpiGroup title="Karar Kayıtları">
              <KpiRow label="Toplam Karar" value={dashboard.decisionTotal} />
              <KpiRow label="Açık Karar" value={dashboard.decisionOpen} tone="amber" />
              <KpiRow label="Geciken Karar" value={dashboard.lateDecisions.length} tone="red" />
              {showAllKpi && (
                <KpiRow label="Tamamlanan" value={dashboard.decisionCompleted} tone="green" />
              )}
            </KpiGroup>

            <KpiGroup title="Müşteri Siparişleri">
              <KpiRow label="Toplam Sipariş" value={dashboard.totalCustomerOrders} />
              <KpiRow label="İşlemde Olan" value={dashboard.activeCustomerOrders} tone="amber" />
              <KpiRow label="Geciken" value={dashboard.lateCustomerOrders} tone="red" />
              <KpiRow label="Toplam KG" value={Math.round(dashboard.customerKg)} />
              {showAllKpi && (
                <>
                  <KpiRow label="Toplam Ürün Adedi" value={dashboard.totalCustomerQty} />
                  <KpiRow label="Sevk Edilen" value={dashboard.shippedCustomerOrders} tone="green" />
                </>
              )}
            </KpiGroup>

            <KpiGroup title="Üretim">
              <KpiRow label="Üretim Kaydı" value={dashboard.productionTotal} />
              <KpiRow label="Üretimde" value={dashboard.productionActive} tone="amber" />
              <KpiRow label="Geciken Üretim" value={dashboard.productionLate} tone="red" />
              <KpiRow label="Fazla Mesai (saat)" value={mesaiToplam} tone="amber" />
              {showAllKpi && (
                <>
                  <KpiRow label="Adam-saat" value={adamSaatToplam} />
                  <KpiRow label="Tamamlanan / Sevk" value={dashboard.productionCompleted} tone="green" />
                  <KpiRow label="Ortalama Üretim %" value={dashboard.avgProduction} />
                </>
              )}
            </KpiGroup>
          </div>

          <button
            type="button"
            onClick={() => setShowAllKpi(!showAllKpi)}
            aria-expanded={showAllKpi}
            className="mt-2 text-xs font-semibold text-blue-700 hover:underline"
            data-tf-noprint
          >
            {showAllKpi ? "▾ Kritik göstergelere dön" : "▸ Tüm göstergeleri göster (17)"}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
          <ChartBox title="Müşteriye Göre Sipariş Adedi">
            <HalkaGrafik
              veri={customerQtyChart}
              birim="adet"
              renkler={PIE_COLORS}
              merkezBaslik="Toplam"
              merkezDeger={customerQtyChart.reduce((t, r) => t + r.value, 0).toLocaleString("tr-TR")}
            />
          </ChartBox>

          <ChartBox title="Ürün Tipine Göre Adet">
            <HalkaGrafik
              veri={productQtyChart}
              birim="adet"
              renkler={PIE_COLORS}
              merkezBaslik="Toplam"
              merkezDeger={productQtyChart.reduce((t, r) => t + r.value, 0).toLocaleString("tr-TR")}
            />
          </ChartBox>

          {ulkeVarMi && (
            <ChartBox title="Ülkeye Göre Sipariş Adedi">
              <HalkaGrafik
                veri={ulkeQtyChart}
                birim="adet"
                renkler={PIE_COLORS}
                merkezBaslik="Toplam"
                merkezDeger={ulkeQtyChart.reduce((t, r) => t + r.value, 0).toLocaleString("tr-TR")}
              />
            </ChartBox>
          )}

          {ulkeVarMi && ulkeKgChart.length > 0 && (
            <ChartBox title="Ülkeye Göre Toplam Ağırlık (KG)">
              <HalkaGrafik
                veri={ulkeKgChart}
                birim="kg"
                renkler={PIE_COLORS}
                merkezBaslik="Toplam"
                merkezDeger={Math.round(ulkeKgChart.reduce((t, r) => t + r.value, 0)).toLocaleString("tr-TR")}
              />
            </ChartBox>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 mb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-slate-800">Ürün Tipine Göre Toplam Ağırlık (KG)</h3>
            <p className="text-sm text-amber-700">
              Genel toplam: {Math.round(dashboard.customerKg).toLocaleString("tr-TR")} kg
            </p>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div>
              {productKgPie.length === 0 ? (
                <p className="text-slate-600 pt-10">Bu dönemde ağırlığı girilmiş sipariş yok (0 kg).</p>
              ) : (
                <HalkaGrafik
                  veri={productKgPie}
                  birim="kg"
                  renkler={PIE_COLORS}
                  merkezBaslik="Toplam"
                  merkezDeger={Math.round(productKgPie.reduce((t, r) => t + r.value, 0)).toLocaleString("tr-TR")}
                />
              )}
            </div>
            <div className="max-h-[270px] overflow-auto rounded-xl border border-slate-200" data-tf-skip="1">
              <table className="w-full text-sm text-slate-800">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2">Ürün Tipi</th>
                    <th className="text-right px-3 py-2">KG</th>
                    <th className="text-right px-3 py-2">Sipariş</th>
                    <th className="text-right px-3 py-2">KG eksik</th>
                  </tr>
                </thead>
                <tbody>
                  {productKgRows.map((r) => (
                    <tr key={r.name} className="border-t border-slate-200">
                      <td className="px-3 py-2">{r.name}</td>
                      <td className={`px-3 py-2 text-right ${r.value > 0 ? "" : "text-red-600"}`}>
                        {r.value.toLocaleString("tr-TR")}
                      </td>
                      <td className="px-3 py-2 text-right">{r.orders}</td>
                      <td className={`px-3 py-2 text-right ${r.missing > 0 ? "text-amber-700" : ""}`}>{r.missing}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 mb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-2">
            <h3 className="text-sm font-bold text-slate-800">Malzeme Çeşidine Göre Ağırlık</h3>
            <p className="text-xl font-bold text-emerald-700">
              Genel Toplam: {materialTotal.toLocaleString("tr-TR")} kg
            </p>
          </div>
          <p className="text-slate-600 text-xs mb-2">
            Müşteri siparişleri toplamı {Math.round(dashboard.customerKg).toLocaleString("tr-TR")} kg =
            malzemesi belirli {Math.round(materialClassifiedTotal).toLocaleString("tr-TR")} kg ({materialRecordCount} siparişte
            malzeme dağılımı girilmiş) + malzeme belirtilmemiş {materialUnspecified.toLocaleString("tr-TR")} kg.
            Talaşlı imalat ({materialTalasli.toLocaleString("tr-TR")} kg) Proje Sipariş Kayıtlarından eklenir.{" "}
            Ürünü belirli olmayan {urunBelirsizKg.toLocaleString("tr-TR")} kg, sac mailinde olup hiçbir siparişe bağlanamayan (ör. stok) miktardır ve müşteri siparişleri toplamına dahil değildir.
          </p>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div>
              <YatayCubuk veri={materialChart} birim="kg" />
            </div>
            <div>
              {materialTotal === 0 ? (
                <p className="text-slate-600 pt-10">Bu dönemde malzeme verisi yok (0 kg).</p>
              ) : (
                <HalkaGrafik
                  veri={materialChart.filter((m) => m.value > 0)}
                  birim="kg"
                  merkezBaslik="Genel toplam"
                  merkezDeger={materialTotal.toLocaleString("tr-TR")}
                />
              )}
            </div>
          </div>
        </div>

        {(() => {
          const withKg = customerKgChart.filter((r) => r.value > 0);
          const zeroKg = customerKgChart.filter((r) => !(r.value > 0));
          const TOP = 8;
          const kgPie = withKg.slice(0, TOP).map((r) => ({
            name: r.name,
            value: r.value,
            missing: r.missing,
            orders: r.orders,
          }));
          const restRows = withKg.slice(TOP);
          if (restRows.length > 0) {
            kgPie.push({
              name: `Diğer (${restRows.length} müşteri)`,
              value: restRows.reduce((a, r) => a + r.value, 0),
              missing: restRows.reduce((a, r) => a + r.missing, 0),
              orders: restRows.reduce((a, r) => a + r.orders, 0),
            });
          }
          const kgTotal = kgPie.reduce((a, r) => a + r.value, 0);
          return (
            <div className="bg-white rounded-xl border border-slate-200 p-3 mb-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Müşteriye Göre Toplam Ağırlık (KG)
                </h3>
                <p className="text-sm text-amber-700">
                  KG verisi eksik sipariş: {ordersWithoutKg} / {customerOrders.length}
                </p>
              </div>

              {kgTotal === 0 ? (
                <p className="text-slate-600 py-6">
                  Bu dönemde ağırlığı girilmiş sipariş yok (0 kg).
                </p>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
                  <div>
                    <HalkaGrafik
                      veri={kgPie}
                      birim="kg"
                      renkler={PIE_COLORS}
                      icOran={0.58}
                      
                      boyut={280}
                      merkezBaslik="Genel toplam"
                      merkezDeger={kgTotal.toLocaleString("tr-TR")}
                    />
                  </div>

                  <div data-tf-skip="1">
                    {kgPie.map((r, index) => (
                      <div
                        key={r.name}
                        className="flex items-center gap-2 py-1 border-b border-slate-100 last:border-0 text-sm"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}
                        />
                        <span className="flex-1 min-w-0 truncate text-slate-800" title={r.name}>
                          {r.name}
                        </span>
                        <b className="text-slate-900">
                          {r.value.toLocaleString("tr-TR")} kg
                        </b>
                        <span className="w-10 text-right text-slate-600">
                          {Math.round((r.value / kgTotal) * 100)}%
                        </span>
                        <span
                          className={`w-12 text-right text-xs ${
                            r.missing > 0 ? "text-amber-700" : "text-slate-500"
                          }`}
                          title="KG verisi eksik sipariş / toplam sipariş"
                        >
                          ({r.missing}/{r.orders})
                        </span>
                      </div>
                    ))}
                    <p className="text-xs text-slate-600 mt-1">
                      Parantez içi: KG verisi eksik sipariş / toplam sipariş.
                    </p>
                  </div>
                </div>
              )}

              {zeroKg.length > 0 && (
                <details className="mt-2 text-xs" data-tf-noprint>
                  <summary className="cursor-pointer font-semibold text-amber-700">
                    KG verisi girilmemiş {zeroKg.length} müşteri (0 kg)
                  </summary>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {zeroKg.map((r) => (
                      <span
                        key={r.name}
                        className="rounded-md bg-amber-100 text-amber-900 px-2 py-0.5"
                      >
                        {r.name} ({r.orders})
                      </span>
                    ))}
                  </div>
                </details>
              )}
            </div>
          );
        })()}

        <div className="grid grid-cols-1 gap-6 mb-6">


          <ListBox title="Son Müşteri Siparişleri">
            {customerOrders.length === 0 && (
              <p className="text-slate-600">Müşteri siparişi bulunamadı.</p>
            )}

            {[...customerOrders]
              .sort((a, b) =>
                String(b.siparis_tarihi || "").localeCompare(String(a.siparis_tarihi || ""))
              )
              .slice(0, 8)
              .map((c) => (
              <InfoRow
                key={c.id}
                title={`${c.siparis_no || "-"} - ${c.proje_adi || "-"}`}
                badge={isCustomerCompleted(c) ? "Tamamlandı" : c.durum || "Bekliyor"}
                text={`Müşteri: ${c.musteri || "-"} | Ürün: ${
                  c.urun_tipi || "-"
                } | Adet: ${c.adet || 0} | Termin: ${c.termin_tarihi || "-"}`}
              />
            ))}
          </ListBox>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <ListBox title="Kritik / Geciken Kararlar">
              {dashboard.criticalOrLateDecisions.length === 0 && (
                <p className="text-slate-600">Kritik veya geciken karar yok.</p>
              )}

              {dashboard.criticalOrLateDecisions.slice(0, 8).map((d) => {
                const gecikti = isLateDate(
                  d.termin_tarihi,
                  isDecisionCompleted(d)
                );

                const durumSecenek = ["Bekliyor", "Devam Ediyor", "Tamamlandı"];
                if (d.durum && !durumSecenek.includes(d.durum)) durumSecenek.push(d.durum);

                return (
                  <InfoRow
                    key={d.id}
                    title={d.karar || "Karar metni boş"}
                    badge={gecikti ? "GECİKTİ" : d.oncelik}
                    danger={gecikti}
                    action={
                      canEdit ? (
                        <select
                          aria-label="Karar durumu"
                          value={d.durum || "Bekliyor"}
                          disabled={statusBusy === d.id}
                          onChange={(e) => updateDecisionStatus(d.id, e.target.value)}
                          className="border border-slate-300 bg-white text-slate-900 rounded-md px-2 py-1 text-xs"
                        >
                          {durumSecenek.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-600">{d.durum || "Bekliyor"}</span>
                      )
                    }
                    text={`Toplantı No: ${d.toplanti_no || "-"} | Sorumlu: ${
                      d.sorumlu || "-"
                    } | Birim: ${d.birim || "-"} | Termin: ${
                      d.termin_tarihi || "-"
                    }`}
                  />
                );
              })}
              {statusErr && <p className="text-xs text-red-600">{statusErr}</p>}
              {dashboard.criticalOrLateDecisions.length > 8 && (
                <Link
                  href="/decision-records"
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Tümünü gör ({dashboard.criticalOrLateDecisions.length} karar) →
                </Link>
              )}
            </ListBox>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3">
            <h3 className="text-sm font-bold text-slate-800 mb-2">Hızlı İşlemler</h3>

            <div className="space-y-3">
              {canEdit && (
                <ActionButton
                  text="Yeni Karar Gir"
                  href="/meeting"
                  color="bg-blue-100 hover:bg-blue-200 text-blue-900"
                />
              )}

              <ActionButton
                text="Karar Kayıtları"
                href="/decision-records"
                color="bg-slate-100 hover:bg-slate-200 text-slate-800"
              />

              <ActionButton
                text="Müşteri Siparişleri"
                href="/customer-orders"
                color="bg-indigo-100 hover:bg-indigo-200 text-indigo-900"
              />

              <ActionButton
                text="Proje Sipariş Kayıtları"
                href="/proje-siparis-kayitlari"
                color="bg-cyan-100 hover:bg-cyan-200 text-cyan-900"
              />

              <ActionButton
                text="Üretim Takip"
                href="/production-tracking"
                color="bg-emerald-100 hover:bg-emerald-200 text-emerald-900"
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function KpiGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
        {title}
      </div>
      <div>{children}</div>
    </div>
  );
}

function KpiRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "red" | "amber" | "green";
}) {
  const toneClass =
    tone === "red"
      ? "text-red-600"
      : tone === "amber"
      ? "text-amber-600"
      : tone === "green"
      ? "text-green-600"
      : "text-slate-900";
  return (
    <div className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-700">{label}</span>
      <b className={`text-base ${toneClass}`}>
        {Number(value || 0).toLocaleString("tr-TR")}
      </b>
    </div>
  );
}

function useChartText() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () =>
      setDark(document.documentElement.getAttribute("data-theme") === "dark");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => mo.disconnect();
  }, []);
  return dark
    ? { text: "#e2e8f0", warn: "#fca5a5" }
    : { text: "#334155", warn: "#dc2626" };
}

function ChartBox({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3">
      <h3 className="text-sm font-bold text-slate-800 mb-2">{title}</h3>
      <div className="w-full min-h-[240px]">{children}</div>
    </div>
  );
}

function ListBox({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3">
      <h3 className="text-sm font-bold text-slate-800 mb-2">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({
  title,
  text,
  badge,
  danger = false,
  action,
}: {
  title: string;
  text: string;
  badge: string;
  danger?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={
        danger
          ? "border border-red-200 rounded-lg px-3 py-2 bg-red-50"
          : "border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold text-slate-900">{title}</h4>
        <div className="flex items-center gap-2 shrink-0">
          {action}
          <span
            className={
              danger
                ? "text-red-600 font-bold text-sm"
                : "text-blue-600 font-bold text-sm"
            }
          >
            {badge}
          </span>
        </div>
      </div>

      <p className="text-sm text-slate-600 mt-2">{text}</p>
    </div>
  );
}

function ActionButton({
  text,
  href,
  color,
}: {
  text: string;
  href: string;
  color: string;
}) {
  return (
    <Link
      href={href}
      className={`block text-center w-full ${color} py-1.5 text-sm rounded-lg font-semibold border border-black/5`}
    >
      {text}
    </Link>
  );
}

export default function DashboardPage() {
  return (
    <SessionProvider>
      <DashboardContent />
    </SessionProvider>
  );
}