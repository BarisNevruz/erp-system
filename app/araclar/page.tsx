"use client";

import SekmeliSayfa, { type Sekme } from "@/components/SekmeliSayfa";

const SEKMELER: Sekme[] = [
  { anahtar: "kaynakli-imalat", baslik: "Kaynaklı İmalat Paketi", simge: "🔩", yukle: () => import("@/app/araclar/KaynakliSekme") },
  { anahtar: "profil-kesim", baslik: "Profil Kesim Optimizasyonu", simge: "📐", yukle: () => import("@/app/araclar/ProfilSekme") },
  { anahtar: "sac-yerlesim", baslik: "Sac Yerleşim (Nesting)", simge: "🧩", yukle: () => import("@/app/araclar/SacYerlesimSekme") },
  { anahtar: "eklemli-vinc", baslik: "Eklemli Vinç Hesabı", simge: "🏗️", yukle: () => import("@/app/araclar/EklemliVincSekme") },
  { anahtar: "treyler-yuk", baslik: "Treyler Yük ve Şasi Analizi", simge: "🚛", yukle: () => import("@/app/araclar/TreylerYukSekme") },
  { anahtar: "kaynak-cekme", baslik: "Kaynak Çekmesi ve Sabitleme", simge: "🗜️", yukle: () => import("@/app/araclar/KaynakCekmeSekme") },
  { anahtar: "sasi-isiyla-duzeltme", baslik: "Şasi Isıyla Düzeltme", simge: "🔥", yukle: () => import("@/app/araclar/SasiIsiSekme") },
  { anahtar: "piston-hesabi", baslik: "Treyler Piston Hesabı", simge: "🛠️", yukle: () => import("@/app/araclar/PistonSekme") },
  { anahtar: "civata-hesabi", baslik: "Cıvata Hesabı", simge: "🔩", yukle: () => import("@/app/araclar/CivataSekme") },
  { anahtar: "yonetmelik-katalogu", baslik: "Yönetmelik Kataloğu", simge: "📐", yukle: () => import("@/app/araclar/KatalogSekme") },
  { anahtar: "drone-tasarimi", baslik: "Drone Tasarımı", simge: "🚁", yukle: () => import("@/app/araclar/DroneSekme") },
];

export default function AraclarPage() {
  return (
    <SekmeliSayfa
      baslik="Araçlar"
      aciklama="Hesaplama programları. Hesaplar kaydedilir, Excel ve PDF olarak alınabilir."
      sekmeler={SEKMELER}
    />
  );
}
