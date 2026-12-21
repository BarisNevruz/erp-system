"use client";

import { useState } from "react";
import Sidebar from "@/components/Sidebar";

export default function SifrePage() {
  const [eski, setEski] = useState("");
  const [yeni, setYeni] = useState("");
  const [yeni2, setYeni2] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    setMesaj("");
    setHata("");
    if (yeni !== yeni2) return setHata("Yeni şifreler aynı değil.");
    setBekle(true);
    const r = await fetch("/api/sifre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eskiSifre: eski, yeniSifre: yeni }),
    });
    const j = await r.json().catch(() => ({}));
    setBekle(false);
    if (!r.ok) return setHata(j.hata || "Şifre değiştirilemedi.");
    setMesaj("Şifreniz değiştirildi.");
    setEski("");
    setYeni("");
    setYeni2("");
  }

  const alan = "w-full border border-slate-300 bg-white text-slate-900 rounded-xl px-4 py-2";

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar />
      <section className="flex-1 min-w-0 p-6">
        <div className="max-w-md bg-white rounded-2xl border border-slate-200 p-6">
          <h1 className="text-xl font-bold text-slate-900 mb-1">Şifremi Değiştir</h1>
          <p className="text-sm text-slate-600 mb-4">
            En az 10 karakter, en az bir harf ve bir rakam olmalı. Microsoft ile giriş yapıyorsanız yönetici şifrenizi
            Ayarlar&apos;dan belirler.
          </p>
          <form onSubmit={kaydet} className="space-y-3">
            <input type="password" autoComplete="current-password" placeholder="Eski şifre" value={eski} onChange={(e) => setEski(e.target.value)} className={alan} />
            <input type="password" autoComplete="new-password" placeholder="Yeni şifre" value={yeni} onChange={(e) => setYeni(e.target.value)} className={alan} required />
            <input type="password" autoComplete="new-password" placeholder="Yeni şifre (tekrar)" value={yeni2} onChange={(e) => setYeni2(e.target.value)} className={alan} required />
            {hata && <p className="text-sm text-red-600">{hata}</p>}
            {mesaj && <p className="text-sm text-green-700">{mesaj}</p>}
            <button type="submit" disabled={bekle} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2 font-semibold disabled:opacity-60">
              {bekle ? "Kaydediliyor..." : "Şifreyi Değiştir"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
