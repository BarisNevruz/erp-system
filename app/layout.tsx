import type { Metadata } from "next";
import "./globals.css";
import TableFilters from "@/components/TableFilters";

export const metadata: Metadata = {
  title: "Star Yağcılar ERP",
  description: "Star Yağcılar ERP - sipariş, üretim ve yönetim paneli",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <TableFilters />
      </body>
    </html>
  );
}
