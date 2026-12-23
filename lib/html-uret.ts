import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

/** Bir React bileşenini ekranda göstermeden HTML metnine çevirir (rapor çıktısı için). */
export function htmlOlarak(el: ReactElement): string {
  const kap = document.createElement("div");
  const kok = createRoot(kap);
  flushSync(() => kok.render(el));
  const html = kap.innerHTML;
  kok.unmount();
  return html;
}
