"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ColumnMapping, ExistingOrder, buildAgirlik, planAgirlik } from "@/lib/excel-import";
import { applyAgirlik, etkinDegisiklikler } from "@/lib/excel-import-write";

type Props = {
  rows: unknown[][];
  headerIdx: number;
  mapping: ColumnMapping;
  onImported: () => void;
};

const FIELD_LABEL: Record<string, string> = {
  toplam_kg: "Toplam KG",
  siyah_sac_kg: "Siyah sac",
  mc700_strenx_kg: "MC700/Strenx",
  hardox_kg: "Hardox/NM450",
  crni_kg: "Paslanmaz",
  aluminyum_kg: "Alüminyum",
  diger_kg: "Diğer",
  kg_notu: "Kg notu",
};

async function fetchOrders() {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("customer_orders")
      .select("*")
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return all;
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "boş" : typeof v === "number" ? v.toLocaleString("tr-TR") : String(v));

function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function AgirlikPanel({ rows, headerIdx, mapping, onImported }: Props) {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cakismaUygula, setCakismaUygula] = useState(false);
  const [step, setStep] = useState("");
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  async function load() {
    setLoadError("");
    setOrders(null);
    try {
      setOrders(await fetchOrders());
    } catch (e: any) {
      setLoadError(e?.message || String(e));
    }
  }
  useEffect(() => {
    load();
  }, []);

  const built = useMemo(() => buildAgirlik(rows, headerIdx, mapping), [rows, headerIdx, mapping]);
  const ops = useMemo(() => (orders ? planAgirlik(built, orders as ExistingOrder[]) : null), [built, orders]);

  const count = (k: string) => (ops || []).filter((x) => x.op === k).length;
  const toWrite = (ops || []).filter((x) => x.op === "update" && etkinDegisiklikler(x.changes, cakismaUygula).length > 0).length;
  const cakismaSayisi = (ops || []).filter((x) => x.op === "update" && x.changes.some((c) => c.conflict)).length;
  const blocked = built.reports.filter((r) => r.status === "block");
  const infos = built.reports.filter((r) => r.msgs.some((m) => m.lvl === "info"));
  const missing = (ops || []).filter((x) => x.op === "missing");

  async function write() {
    if (!ops || !orders || toWrite === 0) return;
    if (!window.confirm(`${toWrite} siparişin ağırlıkları güncellenecek.\n\nÖnce mevcut siparişlerin yedeği bilgisayarınıza indirilecek.\nDevam edilsin mi?`)) return;
    setBusy(true);
    setResult(null);
    try {
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
      downloadJson(`yedek-siparisler-agirlik-${stamp}.json`, { olusturma: d.toISOString(), customer_orders: orders });
      await new Promise((r) => setTimeout(r, 600));
      const rep = await applyAgirlik(supabase as any, ops, setStep, cakismaUygula);
      setResult({ ok: rep.ok, lines: rep.lines });
      if (rep.ok) onImported();
      await load();
    } catch (e: any) {
      setResult({ ok: false, lines: ["İşlem hatası: " + (e?.message || e)] });
    }
    setStep("");
    setBusy(false);
  }

  return (
    <div className="mt-8">
      <h2 className="text-lg font-bold">Önizleme: ne olacak?</h2>
      <p className="text-sm text-slate-600">
        Bu sayfa yeni sipariş açmaz, yalnız iş emri numarası eşleşen siparişlerin ağırlıklarını doğrulanmış mail değerleriyle günceller.
        {!ops && !loadError && " Sistemdeki kayıtlar okunuyor…"}
      </p>
      {loadError && (
        <p className="mt-2 text-sm text-red-700">
          Sistemdeki kayıtlar okunamadı: {loadError}{" "}
          <button onClick={load} className="underline">
            Tekrar dene
          </button>
        </p>
      )}
      {ops && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            {[
              ["Güncellenecek", String(toWrite), "ağırlığı değişen sipariş"],
              ["Değişmeyen", String(count("same")), "zaten aynı"],
              ["Dokunulmayan", String(count("skip")), "ağırlık yok / eşleşmeyen durum"],
              ["Sistemde yok", String(missing.length), "iş emri numarası bulunamadı"],
            ].map(([t, b, s]) => (
              <div key={t} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm text-slate-600">{t}</p>
                <p className="text-2xl font-bold">{b}</p>
                <p className="text-xs text-slate-600 mt-1">{s}</p>
              </div>
            ))}
          </div>

          <label className="flex gap-2 items-start text-sm mt-4">
            <input type="checkbox" checked={cakismaUygula} onChange={(e) => { setCakismaUygula(e.target.checked); setResult(null); }} className="mt-1" />
            <span>
              Çakışan değerler mail ağırlığıyla değiştirilsin ({cakismaSayisi} sipariş)
              <br />
              <span className="text-xs text-slate-500">
                Kapalıyken sistemde dolu bir ağırlık/malzeme değeri mailden farklıysa kayıt DEĞİŞTİRİLMEZ, "⚠ ÇAKIŞMA" olarak listelenir. Boş alanlar her zaman doldurulur.
              </span>
            </span>
          </label>

          {ops.some((x) => x.op === "update") && (
            <details open className="mt-5 text-sm">
              <summary className="cursor-pointer font-semibold">Değişecek siparişler ({toWrite})</summary>
              <ul className="mt-2 space-y-1 max-h-72 overflow-auto">
                {ops
                  .filter((x) => x.op === "update")
                  .map((x, i) => (
                    <li key={i}>
                      <b>{x.rec.is_emri_no}</b> {x.rec.proje_adi}:{" "}
                      {x.changes.map((c) => `${c.conflict ? "⚠ ÇAKIŞMA " : ""}${FIELD_LABEL[c.field] || c.field}: ${show(c.from)} → ${show(c.to)}${c.conflict && !cakismaUygula ? " (yazılmayacak)" : ""}`).join("; ")}
                    </li>
                  ))}
              </ul>
            </details>
          )}
          {missing.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-yellow-800">Sistemde bulunamayan iş emirleri ({missing.length})</summary>
              <p className="mt-1">{missing.map((x) => x.rec.is_emri_no).join(", ")}. Önce İmalat Takip sayfasını içe aktarın.</p>
            </details>
          )}
          {infos.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-700">Notlar ({infos.length})</summary>
              <ul className="mt-1 space-y-1">
                {infos.map((r) => (
                  <li key={r.excelRow}>
                    Satır {r.excelRow} · {r.isEmri}: {r.msgs.filter((m) => m.lvl === "info").map((m) => m.text).join("; ")}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {blocked.length > 0 && (
            <p className="mt-3 text-sm text-red-700">{blocked.length} satır hatalı olduğu için okunmadı.</p>
          )}

          <div className="mt-6 flex items-center gap-4">
            <button
              onClick={write}
              disabled={busy || toWrite === 0}
              className="px-5 py-3 rounded-xl bg-slate-900 text-white font-semibold disabled:opacity-40"
            >
              {busy ? step || "Yazılıyor…" : `Ağırlıkları güncelle (${toWrite})`}
            </button>
          </div>
          {result && (
            <div className={`mt-4 rounded-xl border p-4 text-sm ${result.ok ? "bg-green-50 border-green-200 text-green-900" : "bg-red-50 border-red-200 text-red-900"}`}>
              {result.lines.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
