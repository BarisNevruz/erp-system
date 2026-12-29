// Deneme sürümü: sunucu yoktur. Örnek metin getirir; istenirse kullanıcının kendi anahtarıyla, yalnız Soniox'a bağlanarak gerçek sesi çevirir.
import React, { useState } from "react";
import { supabase } from "./supabase";
import { satirlaraCevir, type Kelime, type Satir } from "../../lib/toplanti-metin";
import type { Cevrim } from "../../lib/toplanti-ses";
let anahtar = ""; // yalnız bellekte durur, sayfa kapanınca silinir
const API = "https://api.soniox.com/v1", WS = "wss://stt-rt.soniox.com/transcribe-websocket";
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const onbellek = new Map<string, Satir[]>();
const aciklama = (kod: number, m?: string) => kod === 401 ? "Anahtar geçersiz. Soniox sayfasından yeniden kopyalayın." : kod === 402 ? "Soniox hesabında bakiye yok ya da harcama sınırı doldu." : "Soniox hatası: " + (m || kod);
class SunucuHatasi extends Error {}

async function ist(yol: string, init: RequestInit = {}) {
  const r = await fetch0(API + yol, { ...init, headers: { Authorization: "Bearer " + anahtar, ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}) } });
  const j: any = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new SunucuHatasi(aciklama(r.status, j.message)); return j;
}
const fetch0: typeof fetch = (...a) => ((window as any).__fetch0 || fetch)(...a); // ana.tsx sahte fetch koymadan önceki asıl hali
const context = (terimler: string[]) => ({ general: [{ key: "Konu", value: "Treyler üretimi yapan bir firmada toplantı" }], terms: terimler.slice(0, 200) });

async function dosyayla(ses: Blob, terimler: string[], durum: (m: string) => void): Promise<Kelime[]> {
  const f = new FormData(); f.append("file", ses, "toplanti." + ({ "audio/webm": "webm", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/ogg": "ogg" }[ses.type] || "webm"));
  const d = await ist("/files", { method: "POST", body: f }); let is = "";
  try {
    is = (await ist("/transcriptions", { method: "POST", body: JSON.stringify({ model: "stt-async-v6", file_id: d.id, language_hints: ["tr"], enable_speaker_diarization: true, context: context(terimler) }) })).id;
    for (;;) { durum("konuşma yazıya çevriliyor"); await bekle(2500); const s = await ist("/transcriptions/" + is); if (s.status === "completed") break; if (s.status === "error" || s.status === "failed") throw new SunucuHatasi(aciklama(0, s.error_message)); }
    return (await ist(`/transcriptions/${is}/transcript`)).tokens;
  } finally { if (is) await ist("/transcriptions/" + is, { method: "DELETE" }).catch(() => {}); await ist("/files/" + d.id, { method: "DELETE" }).catch(() => {}); }
}
/** Tarayıcı dosya yoluna izin vermezse canlı bağlantı kullanılır; ses kendi hızında gönderilir, kayıt süresi kadar sürer. */
function canli(ses: Blob, sure: number, terimler: string[], durum: (m: string) => void) {
  return new Promise<Kelime[]>((tamam, ret) => {
    const w = new WebSocket(WS, ["soniox-api-key", anahtar]), out: Kelime[] = []; let bitti = false; w.binaryType = "arraybuffer";
    w.onopen = async () => {
      w.send(JSON.stringify({ model: "stt-rt-v6", audio_format: "auto", language_hints: ["tr"], enable_speaker_diarization: true, context: context(terimler) }));
      const b = await ses.arrayBuffer(), adim = Math.max(1000, Math.ceil(b.byteLength / Math.max(1, sure / 0.2))), t0 = performance.now();
      for (let i = 0, n = 0; i < b.byteLength && w.readyState === 1; i += adim, n++) { w.send(b.slice(i, i + adim)); if (n % 5 === 0) durum(`konuşma yazıya çevriliyor, %${Math.round((i / b.byteLength) * 100)} (kayıt süresi kadar sürer)`); const k = t0 + n * 200 - performance.now(); if (k > 0) await bekle(k); }
      if (w.readyState === 1) w.send("");
    };
    w.onmessage = (e) => { const j = JSON.parse(e.data); if (j.error_code) { bitti = true; w.close(); return ret(new Error(aciklama(j.error_code, j.error_message))); } for (const t of j.tokens || []) if (t.is_final) out.push(t); if (j.finished) { bitti = true; w.close(); tamam(out); } };
    w.onclose = () => { if (!bitti) ret(new Error("Soniox bağlantısı kurulamadı ya da koptu. Anahtarı ve interneti denetleyin.")); };
  });
}
export async function metneCevir({ id, parcalar, terimler, durum }: Cevrim) {
  if (!anahtar) throw new Error("Deneme dosyasında ses servisi bağlı değil. Yukarıdaki sarı kutudan örnek metni getirin ya da Soniox anahtarınızı girin.");
  const im = id + parcalar.map((p) => p.ses.size).join(), eski = onbellek.get(im); if (eski) return { satirlar: eski };
  const satirlar: Satir[] = []; let kayma = 0;
  for (let i = 0; i < parcalar.length; i++) {
    const { ses, sure } = parcalar[i], ad = parcalar.length > 1 ? `Bölüm ${i + 1}/${parcalar.length}: ` : "", d = (m: string) => durum(ad + m); d("ses gönderiliyor"); let t: Kelime[];
    try { t = await dosyayla(ses, terimler, d); } catch (e) { if (e instanceof SunucuHatasi) throw e; t = await canli(ses, sure, terimler, d); }
    satirlar.push(...satirlaraCevir(t, i + 1, kayma)); kayma += sure;
  }
  if (satirlar.length) onbellek.set(im, satirlar);
  return { satirlar };
}
export async function toplantiSil(id: string) { const { error } = await supabase.from("toplanti_kayitlari").delete().eq("id", id); if (error) throw new Error(error.message); }
export async function sesiSifirla() {}

const ORNEK: [number, number, string][] = [
  [0, 1, "Arkadaşlar başlayalım. Bugün üç konu var: lowbed şasesinin kaynağı, sac terminleri ve kumlama sırası."],
  [9, 2, "Lowbed şasesinde genel kaynak yarın akşam bitiyor. Dingil braketleri henüz gelmedi, onu bekliyoruz."],
  [18, 1, "Dingil braketlerini kim takip ediyor?"],
  [21, 3, "Ben arıyorum. Firma cuma günü teslim edeceğini söyledi, yazılı teyit isteyeceğim."],
  [29, 1, "Tamam. Cuma gününe kadar yazılı teyit alınsın, gelmezse ikinci firmaya sipariş verilsin."],
  [38, 2, "S700MC sacların bükümü için de abkant sırası dolu. Önce hangisini alalım?"],
  [45, 1, "Önce platformun yan profillerini bükelim, lowbed ondan sonra girsin."],
  [52, 3, "Kumlamada iki araç bekliyor. Metalizasyon teli bitmek üzere, bu hafta sipariş geçmemiz lazım."],
  [61, 1, "Metalizasyon teli siparişi bugün verilsin. Başka konu yoksa bitirelim."],
];
export function DenemePaneli({ ornek }: { ornek: (s: Satir[], adlar: Record<string, string>) => void }) {
  const [a, setA] = useState(anahtar);
  return <div id="deneme-ses" className="rounded-2xl border-2 border-amber-400 bg-amber-50 text-amber-950 p-4">
    <b>Bu kutu yalnız deneme dosyasında vardır</b>
    <p className="mt-1">Kayıt, dinleme, düzeltme, karar ve tutanak gerçek çalışır. Yazıya çevirme için iki yol var:</p>
    <div className="flex flex-wrap items-end gap-4 mt-2">
      <button type="button" className="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold" onClick={() => ornek(ORNEK.map(([b, k, m]) => ({ b, k: "1-" + k, m })), {})}>1. Uydurma örnek metni getir</button>
      <label className="font-semibold">2. Kendi sesinizle: Soniox anahtarı<input type="password" autoComplete="off" value={a} onChange={(e) => { setA(e.target.value); anahtar = e.target.value.trim(); }} className="block border border-amber-500 rounded-lg px-3 py-2 bg-white text-slate-900 mt-1 w-72" placeholder="Anahtarı buraya yapıştırın" /></label>
    </div>
    <p className="text-sm mt-2">Anahtar kaydedilmez, sayfa kapanınca silinir ve yalnız Soniox&apos;a gider. Ses ücretlendirilir.</p>
  </div>;
}
