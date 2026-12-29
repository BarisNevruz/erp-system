// Mikrofon kaydı ve bilgisayardaki geçici ses deposu (IndexedDB).
import type { SesParcasi } from "./toplanti-ses";

export const PARCA_SN = 50 * 60; // servis sınırının altında kalmak için kayıt 50 dakikada bir bölünür
const SAKLA_GUN = 7;
type Dilim = { a: string; id: string; parca: number; n: number; ses: Blob; tur: string; sure: number; zaman: number };

function ac(): Promise<IDBDatabase> {
  return new Promise((t, r) => {
    const q = indexedDB.open("erp-toplanti-ses", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("dilim", { keyPath: "a" }).createIndex("id", "id");
    q.onsuccess = () => t(q.result); q.onerror = () => r(q.error);
  });
}
async function islem<T>(mod: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await ac();
  return new Promise((t, r) => {
    const x = db.transaction("dilim", mod); const q = f(x.objectStore("dilim"));
    x.oncomplete = () => { db.close(); t((q as IDBRequest<T>)?.result as T); }; x.onerror = x.onabort = () => { db.close(); r(x.error); };
  });
}
const p6 = (n: number) => String(n).padStart(6, "0");
export const dilimYaz = (id: string, parca: number, n: number, ses: Blob, tur: string, sure: number) =>
  islem("readwrite", (s) => s.put({ a: `${id}/${p6(parca)}/${p6(n)}`, id, parca, n, ses, tur, sure, zaman: Date.now() } satisfies Dilim));
export async function sesGetir(id: string): Promise<SesParcasi[]> {
  const l = (await islem<Dilim[]>("readonly", (s) => s.index("id").getAll(id))) || [], out: SesParcasi[] = [];
  l.sort((a, b) => (a.a < b.a ? -1 : 1));
  for (const p of [...new Set(l.map((x) => x.parca))]) { const d = l.filter((x) => x.parca === p); out.push({ ses: new Blob(d.map((x) => x.ses), { type: d[0].tur }), sure: Math.max(...d.map((x) => x.sure)) }); }
  return out;
}
/** oncesi verilirse yalnız o numaradan önceki bölümler silinir. */
export const sesSil = (id: string, oncesi = Infinity) => islem("readwrite", (s) => { const q = s.index("id").openCursor(id); q.onsuccess = () => { const c = q.result; if (c) { if (c.value.parca < oncesi) c.delete(); c.continue(); } }; });
export async function sonrakiParca(id: string) { const l = (await islem<IDBValidKey[]>("readonly", (s) => s.index("id").getAllKeys(id))) || []; return l.reduce<number>((a, x) => Math.max(a, Number(String(x).split("/")[1]) + 1), 0); }
export const eskiSesleriSil = () => islem("readwrite", (s) => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (Date.now() - c.value.zaman > SAKLA_GUN * 86_400_000) c.delete(); c.continue(); } }; });

export type Kayitci = { duraklat: () => void; surdur: () => void; bitir: () => Promise<void>; sure: () => number; seviye: () => number };

/** Mikrofonu açar, sesi 5 saniyede bir bilgisayara yazar. Bölüm değişirken yeni kayıt, eskisi kapanmadan başlar. */
export async function kayitBaslat(id: string, ilkParca: number, olay: (hata: string) => void): Promise<Kayitci> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Bu tarayıcı ses kaydedemiyor. Chrome veya Edge ile açın ya da ses dosyası yükleyin.");
  let akis: MediaStream;
  try { akis = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch (e: any) { throw new Error(e?.name === "NotFoundError" ? "Mikrofon bulunamadı. Mikrofonu takıp yeniden deneyin." : e?.name === "NotReadableError" ? "Mikrofonu başka bir program kullanıyor. O programı kapatıp yeniden deneyin." : "Mikrofona izin verilmedi. Adres çubuğundaki kilit simgesinden mikrofona izin verin."); }
  const tur = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const ses = new AudioContext(), olcer = ses.createAnalyser(); olcer.fftSize = 1024; ses.createMediaStreamSource(akis).connect(olcer);
  const dizi = new Uint8Array(olcer.fftSize);
  let parca = ilkParca - 1, onceki = 0, calisan = performance.now(), durdu = false, bitti = false, kilit: any = null, r: MediaRecorder;
  const yazilan: Promise<unknown>[] = [];
  const sure = () => (onceki + (durdu ? 0 : performance.now() - calisan)) / 1000;
  const yeni = () => {
    const p = ++parca, bas = sure(); let n = 0;
    const m = new MediaRecorder(akis, { ...(tur ? { mimeType: tur } : {}), audioBitsPerSecond: 32000 });
    m.ondataavailable = (e) => { if (e.data.size) yazilan.push(dilimYaz(id, p, n++, e.data, (m.mimeType || tur).split(";")[0], sure() - bas).catch(() => olay("Ses bilgisayara yazılamadı. Diskte yer kalmamış olabilir."))); };
    m.start(5000); return m;
  };
  const kapat = (m: MediaRecorder) => new Promise<void>((t) => { if (m.state === "inactive") return t(); m.onstop = () => t(); m.stop(); });
  let parcaBas = 0; r = yeni();
  const saat = setInterval(() => { if (!durdu && !bitti && sure() - parcaBas >= PARCA_SN) { const e = r; parcaBas = sure(); r = yeni(); void kapat(e); } }, 1000);
  const uyanik = async () => { try { if (document.visibilityState === "visible" && !bitti) kilit = await (navigator as any).wakeLock?.request("screen"); } catch { /* ekran kilidi desteklenmiyor */ } };
  void uyanik(); document.addEventListener("visibilitychange", uyanik);
  akis.getAudioTracks()[0].onended = () => { if (!bitti) olay("Mikrofon bağlantısı koptu. Buraya kadar olan kayıt duruyor, Kaydı bitir'e basın."); };
  return {
    duraklat: () => { if (durdu) return; onceki += performance.now() - calisan; durdu = true; r.pause(); },
    surdur: () => { if (!durdu) return; calisan = performance.now(); durdu = false; r.resume(); },
    bitir: async () => { if (!durdu) { onceki += performance.now() - calisan; durdu = true; } bitti = true; clearInterval(saat); await kapat(r); await Promise.all(yazilan); akis.getTracks().forEach((t) => t.stop()); void ses.close(); document.removeEventListener("visibilitychange", uyanik); kilit?.release?.(); },
    sure, seviye: () => { olcer.getByteTimeDomainData(dizi); let t = 0; for (const x of dizi) t += ((x - 128) / 128) ** 2; return durdu ? 0 : Math.min(1, Math.sqrt(Math.sqrt(t / dizi.length)) * 1.5); },
  };
}

function sureOku(d: Blob): Promise<number> {
  return new Promise((t) => {
    const a = new Audio(), u = URL.createObjectURL(d), son = (n: number) => { URL.revokeObjectURL(u); t(n); };
    a.onloadedmetadata = () => { if (Number.isFinite(a.duration)) return son(a.duration); a.ondurationchange = () => Number.isFinite(a.duration) && son(a.duration); a.currentTime = 1e9; };
    a.onerror = () => son(0); a.src = u; setTimeout(() => son(0), 15000);
  });
}
function wav(d: Float32Array, hz: number) {
  const b = new DataView(new ArrayBuffer(44 + d.length * 2)), y = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  y(0, "RIFF"); b.setUint32(4, 36 + d.length * 2, true); y(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, hz, true); b.setUint32(28, hz * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); y(36, "data"); b.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([b.buffer as ArrayBuffer], { type: "audio/wav" });
}
const UZANTI: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", opus: "audio/ogg", webm: "audio/webm", aac: "audio/aac", flac: "audio/flac", amr: "audio/amr" };

/** Telefonda kaydedilmiş dosya. Uzun ya da büyük dosya 20 dakikalık bölümlere ayrılır. */
export async function dosyadanAl(id: string, f: File, durum: (m: string) => void) {
  const tur = UZANTI[f.name.split(".").pop()?.toLowerCase() || ""];
  if (!tur) throw new Error("Bu dosya türü desteklenmiyor. MP3, M4A, WAV, OGG veya WEBM seçin.");
  if (!f.size) throw new Error("Dosya boş.");
  const sn = await sureOku(f);
  if (f.size < 48e6 && sn <= PARCA_SN + 300) { if (!sn && f.size > 3e6) throw new Error("Dosyanın süresi okunamadı. MP3 veya M4A olarak kaydedip yeniden deneyin."); await sesSil(id); await dilimYaz(id, 0, 0, f, tur, sn || 1); return; }
  durum("Dosya uzun, bölümlere ayrılıyor");
  let b: AudioBuffer;
  try { b = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await f.arrayBuffer()); }
  catch { throw new Error("Dosya bu bilgisayarda bölünemedi. Kaydı 50 dakikadan kısa dosyalara ayırıp yükleyin."); }
  await sesSil(id); const adim = 20 * 60 * b.sampleRate;
  for (let i = 0; i * adim < b.length; i++) {
    const d = new Float32Array(b.getChannelData(0).subarray(i * adim, (i + 1) * adim));
    for (let k = 1; k < b.numberOfChannels; k++) { const c = b.getChannelData(k); for (let j = 0; j < d.length; j++) d[j] += c[i * adim + j]; }
    if (b.numberOfChannels > 1) for (let j = 0; j < d.length; j++) d[j] /= b.numberOfChannels;
    await dilimYaz(id, i, 0, wav(d, b.sampleRate), "audio/wav", d.length / b.sampleRate);
  }
}
