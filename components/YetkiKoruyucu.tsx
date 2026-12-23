"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { yetkileriYukle, yetkiVarMi, yetkiDinle } from "@/lib/yetki-istemci";

// Yetkisi olmayan kullanıcıya kayıt değiştiren düğmeleri göstermez; indirme yetkisi yoksa yazdırmayı da kapatır.
// Asıl koruma sunucudadır (/api/db ve API uçları); bu katman karışıklığı önler.
// Yazma gerektiren düğmeler (metne göre): ekle / kaydet / sil / güncelle / düzenle vb.
const YAZMA_DUGMESI =
  /^(\+\s*)?(sil|düzenle|kaydet|güncelle|ekle|yeni|geri yükle|pasif yap|aktif yap|onayla|tamamla|iptal et|gönder|mail gönder|kopyala|taşı|yükle|aktar)\b|\b(sil|ekle|kaydet|güncelle|düzenle|kaydını sil|kaydı sil|kaydı güncelle|oluştur)\s*$/i;
const ATLA = ["/sifre", "/login", "/logout"];
import { YETKI_ANAHTARLARI } from "@/lib/yetki";
// Öğeye data-yaz="anahtar" verilirse, kullanıcıda o yetki yokken (ve yetki bilgisi gelene kadar) gizlenir.
const YAZ_CSS =
  "body:not([data-yetki-hazir]) [data-yaz]{display:none!important}" +
  YETKI_ANAHTARLARI.map((k) => `body[data-yok~="${k}"] [data-yaz~="${k}"]{display:none!important}`).join("");
const YAZDIRMA_CSS =
  YAZ_CSS +
  "@media print{body.yazdirma-yasak>*{display:none!important}body.yazdirma-yasak::before{content:'Yazdırma ve PDF çıktısı için yetkiniz yok.';display:block;padding:24px;font:16px sans-serif}}";

export default function YetkiKoruyucu() {
  const yol = usePathname();

  useEffect(() => {
    if (ATLA.some((a) => yol === a || yol.startsWith(a + "/"))) return;
    let gozlemci: MutationObserver | null = null;
    let kapat: (() => void) | null = null;
    let iptal = false;

    const tara = () => {
      // Genel yazma yetkisi olanlara dokunulmaz.
      const yazabilir = yetkiVarMi("veri_yaz") || yetkiVarMi("uretim_yaz") || yetkiVarMi("karar_yaz") || yetkiVarMi("kisi_yaz") || yetkiVarMi("kullanici_yonet");
      document.body.classList.toggle("yazdirma-yasak", !yetkiVarMi("disa_aktar"));
      document.body.dataset.yok = YETKI_ANAHTARLARI.filter((k) => !yetkiVarMi(k)).join(" ");
      document.body.dataset.yetkiHazir = "1";
      if (yazabilir) return;
      document.querySelectorAll<HTMLElement>("main button, main [role=button], section button").forEach((b) => {
        if (b.dataset.yetkiGizli || b.closest("[data-tf-pager]") || b.closest("caption")) return;
        const metin = (b.textContent || "").replace(/\s+/g, " ").trim();
        if (metin && metin.length <= 40 && YAZMA_DUGMESI.test(metin)) {
          b.dataset.yetkiGizli = "1";
          b.style.display = "none";
        }
      });
    };

    void yetkileriYukle().then(() => {
      if (iptal) return;
      tara();
      gozlemci = new MutationObserver(tara);
      gozlemci.observe(document.body, { childList: true, subtree: true });
      kapat = yetkiDinle(tara);
    });

    return () => {
      iptal = true;
      gozlemci?.disconnect();
      kapat?.();
    };
  }, [yol]);

  return <style dangerouslySetInnerHTML={{ __html: YAZDIRMA_CSS }} />;
}
