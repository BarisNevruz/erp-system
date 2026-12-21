"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { startTableFilters } from "@/lib/table-filters";

// Tüm sayfalardaki tablolara sütun bazlı filtre ve sabit başlık ekler.
export default function TableFilters() {
  const pathname = usePathname();

  useEffect(() => {
    return startTableFilters();
  }, [pathname]);

  return null;
}
