import { useSyncExternalStore } from "react";
let yol = "/dashboard"; try { yol = sessionStorage.getItem("erp-deneme-yol") || yol; } catch {}
const d = new Set<() => void>();
export function git(href: string) {
  const [p, h = ""] = href.split("#"); const y = p.split("?")[0] || yol;
  if (y === yol) { if (h) location.hash = h; return; }
  yol = y; try { sessionStorage.setItem("erp-deneme-yol", yol); } catch {}
  history.replaceState(null, "", "#" + h); d.forEach((f) => f()); window.scrollTo(0, 0);
}
export const usePathname = () => useSyncExternalStore((f) => (d.add(f), () => d.delete(f)), () => yol);
export const useRouter = () => ({ push: git, replace: git, refresh() {} });
export const redirect = git;
