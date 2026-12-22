"use client";

import { createContext } from "react";

/** "son10": liste yalnızca en son 10 kaydı gösterir (Veri Girişi sekmesi). "tam": tüm liste, sayfalı (Kayıtlar). */
export type ListeModu = "son10" | "tam";
export const ListeModuContext = createContext<ListeModu>("tam");
