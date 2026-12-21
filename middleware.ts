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
  ],
};