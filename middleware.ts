import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/meeting/:path*",
    "/decision-records/:path*",
    "/decisions/:path*",
    "/daily/:path*",
    "/activity-records/:path*",
    "/settings/:path*",
    "/excel-aktar/:path*",
    "/kaynakli-imalat/:path*",
    "/kaynakli-imalat.html",
    "/profil-kesim/:path*",
    "/profil-kesim.html",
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