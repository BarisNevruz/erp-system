"use client";

import { useEffect } from "react";
import { getSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { rolDuzelt } from "@/lib/roller";

// Yalnızca okuma yetkili roller (Kalite, Görüntüleyici) yazamaz; kayıt değiştiren düğmeleri onlara göstermeyiz.
// Asıl koruma sunucudadır (/api/db); bu yalnızca karışıklığı önler.
const YAZMA_DUGMESI = /^(sil|düzenle|kaydet|güncelle|ekle|kaydı sil|geri yükle|.*\bsil|yeni .+ ekle|\+ ?.+ ekle)$/i;
const ATLA = ["/sifre", "/login", "/logout"];

export default function YetkiKoruyucu() {
  const yol = usePathname();

  useEffect(() => {
    if (ATLA.some((a) => yol === a || yol.startsWith(a + "/"))) return;
    let iptal = false;
    let gozlemci: MutationObserver | null = null;

    getSession().then((s: any) => {
      if (iptal || !s) return;
      const rol = rolDuzelt(s.rol);
      if (rol !== "Kalite" && rol !== "Görüntüleyici") return;

      const tara = () => {
        document.querySelectorAll<HTMLElement>("main button, main [role=button]").forEach((b) => {
          if (b.dataset.yetkiGizli) return;
          const metin = (b.textContent || "").replace(/\s+/g, " ").trim();
          if (metin && metin.length <= 30 && YAZMA_DUGMESI.test(metin)) {
            b.dataset.yetkiGizli = "1";
            b.style.display = "none";
          }
        });
      };
      tara();
      gozlemci = new MutationObserver(tara);
      gozlemci.observe(document.body, { childList: true, subtree: true });
    });

    return () => {
      iptal = true;
      gozlemci?.disconnect();
    };
  }, [yol]);

  return null;
}
