import React, { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { git, usePathname } from "./shim/yol";
import { sifirla } from "./shim/supabase";
import Sidebar from "@/components/Sidebar";
import AramaliSecim from "@/components/AramaliSecim";
import TableFilters from "@/components/TableFilters";
import YetkiKoruyucu from "@/components/YetkiKoruyucu";
import ThemeSwitch from "@/components/ThemeSwitch";
import { IMZA_CSS, IMZA_HTML } from "@/lib/imza";
import Kullanim from "@/app/kullanim/page";
import Dashboard from "@/app/dashboard/page";
import Veri from "@/app/veri-girisi/page";
import Kayitlar from "@/app/kayitlar/page";
import Uretim from "@/app/uretim/page";
import Ayarlar from "@/app/settings/page";
import Gecmis from "@/app/degisiklik-gecmisi/page";
import Musteri from "@/app/customer-orders/page";
import ProjeK from "@/app/proje-siparis-kayitlari/page";
import KararK from "@/app/decision-records/page";
import Karar from "@/app/meeting/page";
import Takip from "@/app/production-tracking/page";
import Faaliyet from "@/app/activity-records/page";
import Akis from "@/app/siparis-akisi/page";
import Sac from "@/app/sac-siparisleri/page";
import Araclar from "@/app/araclar/page";
const Bilgi = ({ m }: { m: string }) => <main className="min-h-screen bg-slate-100 flex"><Sidebar /><section className="p-8 text-slate-900"><div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl">{m}</div></section></main>;
const SAYFA: Record<string, any> = { "/dashboard": Dashboard, "/kullanim": Kullanim, "/veri-girisi": Veri, "/kayitlar": Kayitlar, "/uretim": Uretim, "/settings": Ayarlar, "/degisiklik-gecmisi": Gecmis, "/customer-orders": Musteri, "/proje-siparis-kayitlari": ProjeK, "/decision-records": KararK, "/meeting": Karar, "/production-tracking": Takip, "/activity-records": Faaliyet, "/siparis-akisi": Akis, "/sac-siparisleri": Sac, "/araclar": Araclar };
(window as any).__fetch0 = window.fetch.bind(window);
window.fetch = async (u: any) => new Response(JSON.stringify({ ok: false, error: "Deneme sürümünde mail, şifre ve dosya ekleme işlemleri kapalıdır." }), { status: 503, headers: { "Content-Type": "application/json" } });
// Araçlar tek dosyada çalışsın: public/*.html dosyaları sıkıştırılıp içine gömülür, iframe'e metin olarak verilir.
const ARAC: Record<string, string> = (window as any).__ARAC || {};
const ac = async (ad: string) => new Response(new Blob([Uint8Array.from(atob(ARAC[ad]), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
const eskiSet = HTMLIFrameElement.prototype.setAttribute;
HTMLIFrameElement.prototype.setAttribute = function (k: string, v: string) { if (k === "src" && ARAC[v]) ac(v).then((h) => { this.srcdoc = h; }); else eskiSet.call(this, k, v); };
document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null; const h = a?.getAttribute("href");
  if (!h || !h.startsWith("/") || e.defaultPrevented) return; e.preventDefault();
  if (ARAC[h]) { const w = window.open(""); if (w) ac(h).then((x) => { (w as any).__OCCT = (window as any).__OCCT; w.document.write(x); w.document.close(); }); return; }
  git(h);
});
function Uygulama() {
  const yol = usePathname(); const S = SAYFA[yol];
  return <>
    <div id="deneme-serit" data-tf-noprint="1" data-tf-skip="1" style={{ background: "#7c2d12", color: "#fff", padding: "5px 12px", fontSize: 13, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <b>DENEME SÜRÜMÜ</b><span>28.12.2026 tarihli kayıtların kopyası. Yaptıklarınız yalnız bu tarayıcıda kalır, canlı ERP'yi değiştirmez.</span>
      <button type="button" onClick={() => confirm("Denemede yaptığınız her şey silinip ilk haline dönsün mü?") && sifirla()} style={{ border: "1px solid #fff", borderRadius: 6, padding: "1px 10px" }}>Denemeyi başa al</button>
    </div>
    <Suspense>{S ? <S key={yol} /> : <Bilgi m={"Bu bölüm değişmedi ve denemeye konmadı."} />}</Suspense>
    <style dangerouslySetInnerHTML={{ __html: IMZA_CSS + ".theme-switch{background:#fff!important}html[data-theme=dark] .theme-switch{background:#0f172a!important}" }} /><div dangerouslySetInnerHTML={{ __html: IMZA_HTML }} />
    <TableFilters /><AramaliSecim /><YetkiKoruyucu /><ThemeSwitch />
  </>;
}
createRoot(document.getElementById("kok")!).render(<Uygulama />);
