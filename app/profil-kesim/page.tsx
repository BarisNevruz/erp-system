import Sidebar from "@/components/Sidebar";
import ProfilKesimClient from "./Client";

// Lazer Kesim & Profil Yerleşim Optimizasyonu: tek dosyalık program olduğu gibi
// (public/profil-kesim.html) ERP içinde sol menüden açılır. Program dosyasına dokunulmamıştır.
// Hesaplar Supabase'deki profil_kesim_hesaplar tablosuna kaydedilir; Excel ve PDF çıktısı alınabilir.
export default function ProfilKesimPage() {
  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 min-w-0 p-2 flex flex-col gap-1">
        <ProfilKesimClient />
      </section>
    </main>
  );
}
