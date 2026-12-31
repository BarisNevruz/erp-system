"use client";

import { useEffect } from "react";
import { aramaliSecimKur } from "@/lib/aramali-secim";

/** Bütün sayfalardaki uzun açılır listelere arama kutusu ekler. */
export default function AramaliSecim() {
  useEffect(() => aramaliSecimKur(document), []);
  return null;
}
