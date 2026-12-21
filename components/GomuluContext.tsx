"use client";

import { createContext } from "react";

/** Bir sayfa sekmeli bir ana sayfanın içinde gösteriliyorsa true olur; kendi sol menüsünü çizmez. */
export const GomuluContext = createContext(false);
