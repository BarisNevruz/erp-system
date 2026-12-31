import type { Metadata } from "next";
import "./globals.css";
import TableFilters from "@/components/TableFilters";
import AramaliSecim from "@/components/AramaliSecim";
import YetkiKoruyucu from "@/components/YetkiKoruyucu";
import ThemeSwitch from "@/components/ThemeSwitch";
import { IMZA_CSS, IMZA_HTML } from "@/lib/imza";

export const metadata: Metadata = {
  title: "BARIŞ NEVRUZ ERP",
  description: "BARIŞ NEVRUZ ERP - sipariş, üretim ve yönetim paneli",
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
        <style dangerouslySetInnerHTML={{ __html: IMZA_CSS }} />
        <div dangerouslySetInnerHTML={{ __html: IMZA_HTML }} />
        <TableFilters />
        <AramaliSecim />
        <YetkiKoruyucu />
        <ThemeSwitch />
      </body>
    </html>
  );
}
