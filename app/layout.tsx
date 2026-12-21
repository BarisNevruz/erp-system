import type { Metadata } from "next";
import "./globals.css";
import TableFilters from "@/components/TableFilters";
import ThemeSwitch from "@/components/ThemeSwitch";

export const metadata: Metadata = {
  title: "Star Yağcılar ERP",
  description: "Star Yağcılar ERP - sipariş, üretim ve yönetim paneli",
};

// Kayıtlı tema sayfa çizilmeden uygulanır; böylece açılışta renk yanıp sönmez.
const TEMA_BETIGI = `try{var t=localStorage.getItem("erp-tema");if(t==="soft"||t==="dark"||t==="light"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <TableFilters />
        <ThemeSwitch />
      </body>
    </html>
  );
}
