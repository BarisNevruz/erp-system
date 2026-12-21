import Sidebar from "@/components/Sidebar";
import KaynakliImalatClient from "./Client";

// Kaynaklı İmalat Mühendislik Paketi: tek dosyalık program olduğu gibi (public/kaynakli-imalat.html)
// ERP içinde, sol menüden açılan ayrı bir sekmede çalışır. Program dosyasına dokunulmamıştır.
// Hesaplar Supabase'deki kaynakli_hesaplar tablosuna kaydedilir ve eski kayıtlar listeden açılır.
export default function KaynakliImalatPage() {
  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 min-w-0 p-2 flex flex-col gap-1">
        <KaynakliImalatClient />
      </section>
    </main>
  );
}
