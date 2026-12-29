"use client";

import { useContext, useEffect, useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { rolDuzelt, type Rol } from "@/lib/roller";
import { GomuluContext } from "@/components/GomuluContext";
import { usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

type SidebarProps = {
  fullName?: string;
  role?: string;
};

type MenuItem = {
  label: string;
  icon: string;
  path: string;
  /** Boşsa herkes görür; doluysa bu yetkilerden en az biri gerekir */
  yetkiler?: readonly string[];
};

// Eski adresler açıldığında menüde bağlı oldukları ana bölüm vurgulanır.
const BOLUM: Record<string, string> = {
  "/meeting": "/veri-girisi",
  "/proje-siparis": "/veri-girisi",
  "/daily": "/veri-girisi",
  "/production-progress": "/veri-girisi",
  "/production-stages": "/veri-girisi",
  "/excel-aktar": "/veri-girisi",
  "/customer-orders": "/kayitlar",
  "/sac-siparisleri": "/kayitlar",
  "/proje-siparis-kayitlari": "/kayitlar",
  "/decision-records": "/kayitlar",
  "/activity-records": "/kayitlar",
  "/production-tracking": "/uretim",
  "/production-dashboard": "/uretim",
  "/production-projects": "/uretim",
  "/production-planning": "/uretim",
  "/production-capacity": "/uretim",
  "/production-workers": "/settings",
  "/mail-settings": "/settings",
  "/siparis-akisi": "/kayitlar",
  "/kaynakli-imalat": "/araclar",
  "/profil-kesim": "/araclar",
};

export default function Sidebar({
  fullName: adProp = "",
}: SidebarProps) {
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [sistemAcik, setSistemAcik] = useState(true);

  // Tablet genişliğinde (768-1023px) menü daralmış başlar; içerik daha geniş yer bulur. ‹ › düğmesiyle açılır.
  useEffect(() => {
    try {
      if (window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) setCollapsed(true);
    } catch {
      /* eski tarayıcı */
    }
  }, []);

  // Ad ve rol, giriş yapan kişinin oturumundan gelir (sayfalardan elle verilen değer kullanılmaz).
  // Oturum gelene kadar en kısıtlı menü gösterilir.
  const [oturum, setOturum] = useState<{ ad: string; rol: string; ms: boolean; yetkiler: string[] } | null>(null);
  useEffect(() => {
    let iptal = false;
    getSession().then((s: any) => {
      if (!iptal && s) setOturum({ ad: s.adSoyad || s.user?.name || "", rol: s.rol || "Görüntüleyici", ms: !!s.microsoftBagli, yetkiler: Array.isArray(s.yetkiler) ? s.yetkiler : [] });
    });
    return () => {
      iptal = true;
    };
  }, []);
  const role = rolDuzelt(oturum?.rol);
  const yetkiVar = (liste?: readonly string[]) => !liste || liste.some((k) => oturum?.yetkiler.includes(k));
  const fullName = oturum?.ad || adProp || "Kullanıcı";
  const gomulu = useContext(GomuluContext);
  const bolum = BOLUM[pathname] ?? pathname;

  function active(path: string) {
    return bolum === path
      ? "bg-slate-800 text-white"
      : "text-slate-200 hover:bg-slate-800 hover:text-white";
  }

  const mainMenu: MenuItem[] = [
    { label: "Ana Sayfa", icon: "🏠", path: "/dashboard" },
    { label: "Program Kullanımı", icon: "📖", path: "/kullanim" },
    { label: "Veri Girişi", icon: "✍️", path: "/veri-girisi", yetkiler: ["veri_yaz", "uretim_yaz", "karar_yaz", "excel_yukle"] },
    { label: "Kayıtlar", icon: "📁", path: "/kayitlar" },
    { label: "Üretim", icon: "🏭", path: "/uretim" },
    { label: "Araçlar", icon: "🔩", path: "/araclar" },
  ];

  const systemMenu: MenuItem[] = [
    { label: "Ayarlar", icon: "⚙️", path: "/settings", yetkiler: ["kullanici_yonet", "kisi_gor"] },
    { label: "Değişiklik Geçmişi", icon: "🕘", path: "/degisiklik-gecmisi", yetkiler: ["kullanici_yonet"] },
  ];

  function MenuButton({ item }: { item: MenuItem }) {
    if (!yetkiVar(item.yetkiler)) return null;

    return (
      <Link
        href={item.path}
        onClick={() => setMobileOpen(false)}
        title={collapsed ? item.label : ""}
        className={`w-full flex items-center gap-2.5 rounded-lg text-sm transition ${active(
          item.path
        )} ${collapsed ? "justify-center px-2 py-1.5" : "text-left px-3 py-1.5"}`}
      >
        <span className="text-base shrink-0">{item.icon}</span>
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  }

  const menuContent = (
    <>
      <div
        className={`border-b border-slate-800 ${
          collapsed ? "p-2" : "px-4 py-3"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          {!collapsed ? (
            <div>
              <h1 className="text-lg font-bold leading-tight">{fullName}</h1>
              <p className="text-slate-300 text-xs mt-1">
                Yönetim Paneli · <span className="text-blue-300">{role}</span>
              </p>
            </div>
          ) : (
            <div className="w-11 h-11 rounded-xl bg-slate-800 flex items-center justify-center font-bold">
              BN
            </div>
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex w-8 h-8 items-center justify-center rounded-lg bg-slate-800 text-white hover:bg-slate-700"
            title={collapsed ? "Menüyü Aç" : "Menüyü Daralt"}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>
      </div>

      <nav className={`space-y-0.5 ${collapsed ? "p-2" : "p-3"}`}>
        {mainMenu.map((item) => (
          <MenuButton key={item.path} item={item} />
        ))}

        {systemMenu.some((i) => yetkiVar(i.yetkiler)) && (
          <div className="pt-2 mt-2 border-t border-slate-800">
            {!collapsed && (
              <button
                type="button"
                onClick={() => setSistemAcik(!sistemAcik)}
                aria-expanded={sistemAcik}
                className="keep-size w-full flex items-center justify-between px-3 py-1 mb-1 text-xs uppercase tracking-wide text-slate-400 hover:text-white"
              >
                <span>Sistem</span>
                <span>{sistemAcik ? "▾" : "▸"}</span>
              </button>
            )}

            {(collapsed || sistemAcik) &&
              systemMenu.map((item) => (
                <MenuButton key={item.path} item={item} />
              ))}
          </div>
        )}
      </nav>

      <div className={`${collapsed ? "p-2" : "p-3"}`}>
        {!collapsed && oturum && yetkiVar(["mail_gonder"]) && (
          <button
            type="button"
            onClick={() => signIn("azure-ad", { callbackUrl: window.location.href })}
            title="Mail göndermek için Microsoft hesabınızla giriş yapar; aynı sayfaya geri dönersiniz."
            className="keep-size w-full text-left px-3 py-1.5 mb-1 text-sm text-slate-300 hover:text-white"
          >
            {oturum.ms ? "📧 Microsoft bağlantısını yenile" : "📧 Mail için Microsoft'a bağlan"}
          </button>
        )}
        {!collapsed && (
          <Link
            href="/sifre"
            onClick={() => setMobileOpen(false)}
            className="keep-size block w-full text-left px-3 py-1.5 mb-1 text-sm text-slate-300 hover:text-white"
          >
            🔑 Şifremi Değiştir
          </Link>
        )}
        {!collapsed && <LogoutButton />}
      </div>
    </>
  );

  if (gomulu) return null;

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-2 left-2 z-50 bg-slate-950 text-white px-3 py-2 text-sm rounded-lg shadow-lg"
      >
        ☰ Menü
      </button>

      <aside
        className={`hidden md:block bg-slate-950 text-white shrink-0 overflow-y-auto sticky top-0 self-start h-screen transition-all duration-300 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        {menuContent}
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />

          <aside className="relative w-64 max-w-[85vw] bg-slate-950 text-white min-h-screen overflow-y-auto">
            <div className="flex justify-end p-3">
              <button
                onClick={() => setMobileOpen(false)}
                className="bg-slate-800 text-white px-3 py-2 rounded-lg"
              >
                ✕
              </button>
            </div>

            {menuContent}
          </aside>
        </div>
      )}
    </>
  );
}