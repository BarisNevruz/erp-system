import React from "react";
import { YETKI_ANAHTARLARI } from "../../lib/yetki";
const profil = (window as any).__TOHUM.profiles.find((p: any) => p.role === "Yönetici") || {};
const s = { user: { name: profil.full_name, email: profil.email || "deneme" }, adSoyad: profil.full_name, rol: "Yönetici", microsoftBagli: false, yetkiler: [...YETKI_ANAHTARLARI] };
export const getSession = async () => s;
export const useSession = () => ({ data: s, status: "authenticated" });
export const SessionProvider = ({ children }: any) => <>{children}</>;
export const signIn = async () => alert("Deneme sürümünde Microsoft bağlantısı kapalıdır.");
export const signOut = async () => alert("Deneme sürümünde çıkış yoktur. Pencereyi kapatabilirsiniz.");
