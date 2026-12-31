"use client";

import SekmeliSayfa, { type Sekme } from "@/components/SekmeliSayfa";

const SEKMELER: Sekme[] = [
  { anahtar: "takip", baslik: "Üretim Takip", simge: "🏭", yukle: () => import("@/app/production-tracking/page") },
  { anahtar: "dashboard", baslik: "Üretim Dashboard", simge: "📊", yukle: () => import("@/app/production-dashboard/page") },
  { anahtar: "projeler", baslik: "Üretim Projeleri", simge: "🧩", yukle: () => import("@/app/production-projects/page") },
  { anahtar: "planlama", baslik: "Üretim Planlama", simge: "📅", yukle: () => import("@/app/production-planning/page") },
  { anahtar: "arac-adam-saat", baslik: "Araç Adam-Saat", simge: "⏱️", yukle: () => import("@/app/arac-adam-saat/page") },
  { anahtar: "kapasite", baslik: "Kapasite Planlama", simge: "⚙️", yukle: () => import("@/app/production-capacity/page") },
];

export default function UretimPage() {
  return (
    <SekmeliSayfa
      baslik="Üretim"
      aciklama="Üretim takibi, planlama, araç adam-saati, kapasite. Personel Ayarlar sayfasındadır. Üretim ilerlemesi ve aşama girişi Veri Girişi sayfasındadır."
      sekmeler={SEKMELER}
    />
  );
}
