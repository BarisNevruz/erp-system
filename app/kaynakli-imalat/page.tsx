import Sidebar from "@/components/Sidebar";

// Kaynaklı İmalat Mühendislik Paketi: tek dosyalık program olduğu gibi (public/kaynakli-imalat.html)
// ERP içinde, sol menüden açılan ayrı bir sekmede çalışır. Program dosyasına dokunulmamıştır.
export default function KaynakliImalatPage() {
  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 min-w-0 p-2 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 px-1">
          <h1 className="text-base font-bold text-slate-900">
            Kaynaklı İmalat Mühendislik Paketi
          </h1>
          <a
            href="/kaynakli-imalat.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Yeni sekmede aç ↗
          </a>
        </div>
        <iframe
          src="/kaynakli-imalat.html"
          title="Kaynaklı İmalat Mühendislik Paketi"
          className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
          style={{ minHeight: "calc(100vh - 4.5rem)" }}
        />
      </section>
    </main>
  );
}
