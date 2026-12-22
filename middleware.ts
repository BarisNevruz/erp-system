import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { rolDuzelt } from "@/lib/roller";
import { sayfaIzinliMi } from "@/lib/sayfa-yetki";

export default withAuth(
  function middleware(req) {
    const tokenRol = (req.nextauth?.token as any)?.rol;
    // Rol bilgisi yoksa engelleme (veri erişimini zaten sunucu denetler).
    const rol = rolDuzelt(tokenRol);
    if (tokenRol && !sayfaIzinliMi(req.nextUrl.pathname, rol)) {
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
    "/vinc-kaldirma-simulatoru.html",
    "/treyler-piston-hesabi.html",
    "/civata-hesabi.html",
    "/yonetmelik-katalogu.html",
    "/sifre/:path*",
    "/veri-girisi/:path*",
    "/kayitlar/:path*",
    "/uretim/:path*",
    "/araclar/:path*",
    "/customer-orders/:path*",
    "/proje-siparis/:path*",
    "/proje-siparis-kayitlari/:path*",
    "/production-tracking/:path*",
    "/production-workers/:path*",
    "/production-projects/:path*",
    "/production-progress/:path*",
    "/production-stages/:path*",
    "/production-planning/:path*",
    "/production-capacity/:path*",
    "/production-dashboard/:path*",
    "/mail-settings/:path*",
  ],
};