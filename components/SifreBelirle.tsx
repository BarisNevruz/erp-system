"use client";

import { useState } from "react";

type Kullanici = { email: string; full_name: string; active: boolean };

/** Yönetici, seçtiği kullanıcıya şifre belirler (Ayarlar > Kullanıcı Yönetimi). */
export default function SifreBelirle({ users }: { users: Kullanici[] }) {
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function kaydet() {
    setMesaj("");
    setHata("");
    if (!email) return setHata("Önce kullanıcıyı seçin.");
    setBekle(true);
    const r = await fetch("/api/sifre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, yeniSifre: sifre }),
    });
    const j = await r.json().catch(() => ({}));
    setBekle(false);
    if (!r.ok) return setHata(j.hata || "Şifre belirlenemedi.");
    setSifre("");
    setMesaj("Şifre belirlendi. Kişiye şifresini güvenli bir yoldan iletin; kendisi sonradan değiştirebilir.");
  }

  return (
    <div className="mt-4 rounded-xl border border-slate-200 p-3">
      <div className="font-semibold text-slate-900 mb-2">Şifre Belirle</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select value={email} onChange={(e) => setEmail(e.target.value)} className="input">
          <option value="">Kullanıcı seçin</option>
          {users
            .filter((u) => u.active)
            .map((u) => (
              <option key={u.email} value={u.email}>
                {u.full_name} ({u.email})
              </option>
            ))}
        </select>
        <input
          type="password"
          autoComplete="new-password"
          value={sifre}
          onChange={(e) => setSifre(e.target.value)}
          placeholder="Yeni şifre (en az 10 karakter, harf ve rakam)"
          className="input"
        />
        <button onClick={kaydet} disabled={bekle} className="btn-blue">
          {bekle ? "Kaydediliyor..." : "Şifreyi Kaydet"}
        </button>
      </div>
      {hata && <p className="text-sm text-red-600 mt-2">{hata}</p>}
      {mesaj && <p className="text-sm text-green-700 mt-2">{mesaj}</p>}
    </div>
  );
}
