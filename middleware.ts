import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { rolDuzelt } from "@/lib/roller";
import { sayfaIzinliMi } from "@/lib/sayfa-yetki";
import { etkinYetkiler } from "@/lib/yetki";

export default withAuth(
  function middleware(req) {
    const token: any = req.nextauth?.token;
    // Token'da yetki listesi yoksa (eski oturum) role göre varsayılan kullanılır; veri erişimini zaten sunucu denetler.
    const yetkiler: string[] = Array.isArray(token?.yetkiler)
      ? token.yetkiler
      : etkinYetkiler(rolDuzelt(token?.rol), null);
    if (token && !sayfaIzinliMi(req.nextUrl.pathname, yetkiler)) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return NextResponse.next();
  },
  {
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/kullanim/:path*",
    "/meeting/:path*",
    "/decision-records/:path*",
    "/daily/:path*",
    "/activity-records/:path*",
    "/settings/:path*",
    "/excel-aktar/:path*",
    "/kaynakli-imalat/:path*",
    "/kaynakli-imalat.html",
    "/profil-kesim/:path*",
    "/profil-kesim.html",
    "/eklemli-vinc-hesabi.html",
    "/sasi-isiyla-duzeltme.html",
    "/kaynak-cekme.html",
    "/treyler-yuk-hesabi.html",
    "/sac-yerlesim.html",
    "/treyler-piston-hesabi.html",
    "/civata-hesabi.html",
    "/yonetmelik-katalogu.html",
    "/drone-tasarimi.html",
    "/sifre/:path*",
    "/veri-girisi/:path*",
    "/kayitlar/:path*",
    "/uretim/:path*",
    "/araclar/:path*",
    "/customer-orders/:path*",
    "/sac-siparisleri/:path*",
    "/siparis-akisi/:path*",
    "/proje-siparis/:path*",
    "/proje-siparis-kayitlari/:path*",
    "/production-tracking/:path*",
    "/production-workers/:path*",
    "/production-projects/:path*",
    "/production-progress/:path*",
    "/production-stages/:path*",
    "/production-planning/:path*",
    "/production-capacity/:path*",
    "/arac-adam-saat/:path*",
    "/mailden-al/:path*",
    "/production-dashboard/:path*",
    "/mail-settings/:path*",
  ],
};