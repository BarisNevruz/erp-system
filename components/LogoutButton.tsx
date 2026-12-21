"use client";

import { signOut } from "next-auth/react";

export default function LogoutButton() {
  async function logout() {
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <button
      onClick={logout}
      style={{
        padding: "8px 14px",
        background: "#dc2626",
        color: "white",
        border: "none",
        borderRadius: "8px",
        cursor: "pointer",
      }}
    >
      Çıkış Yap
    </button>
  );
}