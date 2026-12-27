"use client";

import SekmeliSayfa, { type Sekme } from "@/components/SekmeliSayfa";

const SEKMELER: Sekme[] = [
  { anahtar: "musteri-siparisleri", baslik: "Müşteri Siparişleri", simge: "📋", yukle: () => import("@/app/customer-orders/page") },
  { anahtar: "proje-siparisleri", baslik: "Proje Siparişleri", simge: "📦", yukle: () => import("@/app/proje-siparis-kayitlari/page") },
  { anahtar: "sac-siparisleri", baslik: "Sac Siparişleri", simge: "🔩", yukle: () => import("@/app/sac-siparisleri/page") },
  { anahtar: "toplanti-kararlari", baslik: "Toplantı Kararları", simge: "📁", yukle: () => import("@/app/decision-records/page") },
  { anahtar: "faaliyet-kayitlari", baslik: "Faaliyet Kayıtları", simge: "📄", yukle: () => import("@/app/activity-records/page") },
  { anahtar: "siparis-akisi", baslik: "Sipariş Akışı", simge: "🔀", yukle: () => import("@/app/siparis-akisi/page") },
];

export default function KayitlarPage() {
  return (
    <SekmeliSayfa
      baslik="Kayıtlar"
      aciklama="Girilmiş kayıtları listeleyin, süzün, düzenleyin ve Excel veya PDF olarak alın."
      sekmeler={SEKMELER}
    />
  );
}
