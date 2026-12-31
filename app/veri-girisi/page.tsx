"use client";

import SekmeliSayfa, { type Sekme } from "@/components/SekmeliSayfa";

const SEKMELER: Sekme[] = [
  { anahtar: "musteri-siparisi", baslik: "Müşteri Siparişi", simge: "📋", yukle: () => import("@/app/veri-girisi/MusteriSiparisSekme"), yetkiler: ["veri_yaz"] },
  { anahtar: "proje-siparisi", baslik: "Proje Siparişi", simge: "📦", yukle: () => import("@/app/proje-siparis/page"), yetkiler: ["veri_yaz"] },
  { anahtar: "mailden-al", baslik: "Mailden Al", simge: "✉️", yukle: () => import("@/app/mailden-al/page"), yetkiler: ["veri_yaz"] },
  { anahtar: "toplanti-karari", baslik: "Toplantı Kararı", simge: "📝", yukle: () => import("@/app/meeting/page"), yetkiler: ["karar_yaz"] },
  { anahtar: "toplanti-kaydi", baslik: "Toplantı Ses Kaydı", simge: "🎙️", yukle: () => import("@/app/veri-girisi/ToplantiKaydiSekme"), yetkiler: ["karar_yaz"] },
  { anahtar: "gunluk-faaliyet", baslik: "Günlük Faaliyet", simge: "🗓️", yukle: () => import("@/app/daily/page"), yetkiler: ["uretim_yaz"] },
  { anahtar: "uretim-ilerlemesi", baslik: "Üretim İlerlemesi", simge: "📈", yukle: () => import("@/app/production-progress/page"), yetkiler: ["uretim_yaz"] },
  { anahtar: "uretim-asamalari", baslik: "Üretim Aşamaları", simge: "🔧", yukle: () => import("@/app/production-stages/page"), yetkiler: ["uretim_yaz"] },
  { anahtar: "firma-ziyareti", baslik: "Firma Ziyareti", simge: "🏢", yukle: () => import("@/app/veri-girisi/FirmaZiyaretSekme"), yetkiler: ["veri_yaz"] },
  { anahtar: "excel-aktarimi", baslik: "Excel Aktarımı", simge: "📥", yukle: () => import("@/app/excel-aktar/page"), yetkiler: ["excel_yukle"] },
];

export default function VeriGirisiPage() {
  return (
    <SekmeliSayfa
      baslik="Veri Girişi"
      aciklama="Tüm veri girişleri buradan yapılır. Girilen veriler ilgili kayıt, üretim ve rapor sayfalarına otomatik yansır."
      sekmeler={SEKMELER}
    />
  );
}
