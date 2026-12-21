"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Tema = "light" | "soft" | "dark";

const SECENEKLER: { id: Tema; label: string }[] = [
  { id: "light", label: "Açık" },
  { id: "soft", label: "Soft" },
  { id: "dark", label: "Koyu" },
];

export default function ThemeSwitch() {
  const pathname = usePathname();
  const [tema, setTema] = useState<Tema>("light");

  useEffect(() => {
    const t = document.documentElement.getAttribute("data-theme");
    if (t === "soft" || t === "dark" || t === "light") setTema(t);
  }, []);

  function sec(t: Tema) {
    setTema(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("erp-tema", t);
    } catch {
      // saklanamazsa seçim yalnızca bu oturumda geçerli olur
    }
  }

  if (pathname === "/login" || pathname === "/logout") return null;

  return (
    <div
      data-tf-noprint
      data-tf-skip="1"
      className="theme-switch"
      role="group"
      aria-label="Sayfa rengi"
    >
      {SECENEKLER.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => sec(o.id)}
          aria-pressed={tema === o.id}
          className={`keep-size theme-switch-btn ${tema === o.id ? "is-on" : ""}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
