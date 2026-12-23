// Ortak giriş ayarları: Microsoft (mevcut) + e-posta/şifre (Microsoft'tan bağımsız).
import AzureADProvider from "next-auth/providers/azure-ad";
import CredentialsProvider from "next-auth/providers/credentials";
import { profilGetir, sifreyleGiris } from "@/lib/giris";

const ROL_YENILEME_MS = 60 * 1000;

export const authOptions: any = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      tenantId: process.env.AZURE_AD_TENANT_ID!,
      authorization: {
        params: {
          scope: "openid profile email User.Read Mail.Send",
          prompt: "consent",
        },
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "E-posta ve şifre",
      credentials: {
        email: { label: "E-posta", type: "text" },
        password: { label: "Şifre", type: "password" },
      },
      async authorize(credentials: any) {
        return await sifreyleGiris(String(credentials?.email ?? ""), String(credentials?.password ?? ""));
      },
    }),
  ],

  secret: process.env.NEXTAUTH_SECRET,

  pages: {
    signIn: "/login",
  },

  callbacks: {
    async jwt({ token, account, user }: any) {
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }

      if (account?.refresh_token) {
        token.refreshToken = account.refresh_token;
      }

      if (user?.email && !token.email) token.email = user.email;

      // Rol ve ad: girişte ve en fazla 5 dakikada bir veritabanından yenilenir.
      // Böylece pasife alınan ya da rolü değişen kullanıcı kısa sürede etkilenir.
      const simdi = Date.now();
      if (token.email && (!token.rolZamani || !Array.isArray(token.yetkiler) || simdi - Number(token.rolZamani) > ROL_YENILEME_MS)) {
        try {
          const p = await profilGetir(String(token.email));
          token.rol = p && p.active ? p.role : "Görüntüleyici";
          token.yetkiler = p && p.active ? p.yetkiler : [];
          token.adSoyad = p?.full_name || token.name || token.email;
          token.aktif = p ? p.active : true;
          token.rolZamani = simdi;
        } catch {
          // Veritabanına ulaşılamazsa önceki değer korunur.
        }
      }

      return token;
    },

    async session({ session, token }: any) {
      return {
        ...session,
        accessToken: token.accessToken,
        refreshToken: token.refreshToken,
        // Mail göndermek için Microsoft hesabının bağlı olup olmadığı (şifreyle girişte false).
        microsoftBagli: !!token.accessToken,
        rol: token.rol ?? "Görüntüleyici",
        yetkiler: Array.isArray(token.yetkiler) ? token.yetkiler : [],
        adSoyad: token.adSoyad ?? session?.user?.name ?? "",
      };
    },

    // Aynı siteye ait adresler korunur (örneğin Microsoft bağlandıktan sonra aynı sayfaya dönülür); başka adres ana sayfaya gider.
    async redirect({ url, baseUrl }: any) {
      if (typeof url === "string" && (url === baseUrl || url.startsWith(baseUrl + "/"))) return url;
      return `${baseUrl}/dashboard`;
    },
  },
};
