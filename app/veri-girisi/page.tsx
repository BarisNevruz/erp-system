"use client";

import SekmeliSayfa, { type Sekme } from "@/components/SekmeliSayfa";

const SEKMELER: Sekme[] = [
  { anahtar: "musteri-siparisi", baslik: "Müşteri Siparişi", simge: "📋", yukle: () => import("@/app/veri-girisi/MusteriSiparisSekme"), roller: ["Yönetici", "Mühendis"] },
  { anahtar: "proje-siparisi", baslik: "Proje Siparişi", simge: "🛒", yukle: () => import("@/app/proje-siparis/page"), roller: ["Yönetici", "Mühendis"] },
  { anahtar: "toplanti-karari", baslik: "Toplantı Kararı", simge: "📝", yukle: () => import("@/app/meeting/page"), roller: ["Yönetici", "Mühendis"] },
  { anahtar: "gunluk-faaliyet", baslik: "Günlük Faaliyet", simge: "🗓️", yukle: () => import("@/app/daily/page"), roller: ["Yönetici", "Mühendis", "Operatör"] },
  { anahtar: "uretim-ilerlemesi", baslik: "Üretim İlerlemesi", simge: "📈", yukle: () => import("@/app/production-progress/page"), roller: ["Yönetici", "Mühendis", "Operatör"] },
  { anahtar: "uretim-asamalari", baslik: "Üretim Aşamaları", simge: "🔧", yukle: () => import("@/app/production-stages/page"), roller: ["Yönetici", "Mühendis", "Operatör"] },
  { anahtar: "excel-aktarimi", baslik: "Excel Aktarımı", simge: "📥", yukle: () => import("@/app/excel-aktar/page"), roller: ["Yönetici", "Mühendis"] },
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
