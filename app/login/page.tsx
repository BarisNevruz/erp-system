"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function girisYap(e: React.FormEvent) {
    e.preventDefault();
    setHata("");
    setBekle(true);
    const r = await signIn("credentials", { email, password: sifre, redirect: false });
    setBekle(false);
    if (r?.error) {
      setHata(
        r.error.includes("KILITLI")
          ? "Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin."
          : r.error.includes("SUNUCU_ANAHTARI_YOK")
          ? "E-posta ve şifre ile giriş henüz etkin değil. Microsoft ile giriş yapın."
          : "E-posta veya şifre hatalı."
      );
      return;
    }
    window.location.href = "/dashboard";
  }

  const alan =
    "w-full border border-slate-300 bg-white text-slate-900 rounded-xl px-4 py-3 keep-size";

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100">
      <div className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md">
        <h1 className="text-3xl font-bold mb-3">
          BARIŞ NEVRUZ ERP
        </h1>

        <p className="text-slate-600 mb-6">
          E-posta ve şifrenizle giriş yapın.
        </p>

        <form onSubmit={girisYap} className="space-y-3">
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-posta"
            className={alan}
            required
          />
          <input
            type="password"
            autoComplete="current-password"
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            placeholder="Şifre"
            className={alan}
            required
          />
          {hata && <p className="text-sm text-red-600">{hata}</p>}
          <button
            type="submit"
            disabled={bekle}
            className="keep-size w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold disabled:opacity-60"
          >
            {bekle ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-slate-200" />
          <span>veya</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          onClick={() =>
            signIn("azure-ad", {
              callbackUrl: "/dashboard",
            })
          }
          className="keep-size w-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 py-3 rounded-xl font-semibold"
        >
          Microsoft ile Giriş Yap
        </button>
      </div>
    </main>
  );
}
