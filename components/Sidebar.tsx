"use client";

import { useEffect, useState } from "react";
import { getSession } from "next-auth/react";
import { rolDuzelt, duzenleyebilirMi } from "@/lib/roller";
import { usePathname, useRouter } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

type SidebarProps = {
  fullName?: string;
  role?: string;
};

type MenuItem = {
  label: string;
  icon: string;
  path: string;
  editOnly?: boolean;
};

export default function Sidebar({
  fullName: adProp = "",
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [uretimAcik, setUretimAcik] = useState(true);
  const [sistemAcik, setSistemAcik] = useState(true);

  // Ad ve rol, giriş yapan kişinin oturumundan gelir (sayfalardan elle verilen değer kullanılmaz).
  // Oturum gelene kadar en kısıtlı menü gösterilir.
  const [oturum, setOturum] = useState<{ ad: string; rol: string } | null>(null);
  useEffect(() => {
    let iptal = false;
    getSession().then((s: any) => {
      if (!iptal && s) setOturum({ ad: s.adSoyad || s.user?.name || "", rol: s.rol || "Görüntüleyici" });
    });
    return () => {
      iptal = true;
    };
  }, []);
  const role = rolDuzelt(oturum?.rol);
  const fullName = oturum?.ad || adProp || "Kullanıcı";
  const canEdit = duzenleyebilirMi(role);

  function active(path: string) {
    return pathname === path
      ? "bg-slate-800 text-white"
      : "text-slate-200 hover:bg-slate-800 hover:text-white";
  }

  function go(path: string) {
    router.push(path);
    setMobileOpen(false);
  }

  const mainMenu: MenuItem[] = [
    { label: "Ana Sayfa", icon: "🏠", path: "/dashboard" },
    { label: "Müşteri Siparişleri", icon: "📋", path: "/customer-orders" },
    { label: "Toplantı Karar Girişi", icon: "📝", path: "/meeting", editOnly: true },
    { label: "Karar Kayıtları", icon: "📁", path: "/decision-records" },
    { label: "Günlük Faaliyet", icon: "🗓️", path: "/daily" },
    { label: "Faaliyet Kayıtları", icon: "📄", path: "/activity-records" },
    { label: "Proje Sipariş Girişi", icon: "🛒", path: "/proje-siparis", editOnly: true },
    { label: "Proje Sipariş Kayıtları", icon: "📦", path: "/proje-siparis-kayitlari" },
    { label: "Excel'den Veri Aktar", icon: "📥", path: "/excel-aktar", editOnly: true },
    { label: "Kaynaklı İmalat Paketi", icon: "🔩", path: "/kaynakli-imalat" },
    { label: "Profil Kesim Optimizasyonu", icon: "📐", path: "/profil-kesim" },
  ];

  const productionMenu: MenuItem[] = [
    { label: "Üretim Takip", icon: "🏭", path: "/production-tracking" },
    { label: "Üretim Personelleri", icon: "👷", path: "/production-workers" },
    { label: "Üretim Projeleri", icon: "🧩", path: "/production-projects" },
    { label: "Üretim İlerlemesi", icon: "📈", path: "/production-progress" },
    { label: "Üretim Aşamaları", icon: "🔧", path: "/production-stages" },
    { label: "Üretim Planlama", icon: "📅", path: "/production-planning" },
    { label: "Kapasite Planlama", icon: "⚙️", path: "/production-capacity" },
    { label: "Üretim Dashboard", icon: "📊", path: "/production-dashboard" },
  ];

  const systemMenu: MenuItem[] = [
    { label: "Ayarlar", icon: "⚙️", path: "/settings" },
    { label: "Mail Ayarları", icon: "✉️", path: "/mail-settings" },
  ];

  function MenuButton({ item }: { item: MenuItem }) {
    if (item.editOnly && !canEdit) return null;

    return (
      <button
        onClick={() => go(item.path)}
        title={collapsed ? item.label : ""}
        className={`w-full flex items-center gap-2.5 rounded-lg text-sm transition ${active(
          item.path
        )} ${collapsed ? "justify-center px-2 py-1.5" : "text-left px-3 py-1.5"}`}
      >
        <span className="text-base shrink-0">{item.icon}</span>
        {!collapsed && <span className="truncate">{item.label}</span>}
      </button>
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

        <div className="pt-2 mt-2 border-t border-slate-800">
          {!collapsed && (
            <button
              type="button"
              onClick={() => setUretimAcik(!uretimAcik)}
              aria-expanded={uretimAcik}
              className="keep-size w-full flex items-center justify-between px-3 py-1 mb-1 text-xs uppercase tracking-wide text-slate-400 hover:text-white"
            >
              <span>Üretim</span>
              <span>{uretimAcik ? "▾" : "▸"}</span>
            </button>
          )}

          {(collapsed || uretimAcik) &&
            productionMenu.map((item) => (
              <MenuButton key={item.path} item={item} />
            ))}
        </div>

        {role === "Yönetici" && (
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
        {!collapsed && (
          <button
            type="button"
            onClick={() => go("/sifre")}
            className="keep-size w-full text-left px-3 py-1.5 mb-1 text-sm text-slate-300 hover:text-white"
          >
            🔑 Şifremi Değiştir
          </button>
        )}
        {!collapsed && <LogoutButton />}
      </div>
    </>
  );

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-3 left-3 z-50 bg-slate-950 text-white px-3 py-1.5 text-sm rounded-lg shadow-lg"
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