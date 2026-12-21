// Şifre özetleme (yalnızca sunucuda kullanılır). Ek paket gerektirmez: Node'un scrypt işlevi.
import { randomBytes, scrypt, timingSafeEqual } from "crypto";

const N = 16384;
const KEYLEN = 64;

function scryptAsync(sifre: string, tuz: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(sifre, tuz, KEYLEN, { N }, (err, key) => (err ? reject(err) : resolve(key as Buffer)));
  });
}

export async function sifreHashle(sifre: string): Promise<string> {
  const tuz = randomBytes(16);
  const key = await scryptAsync(sifre, tuz);
  return `scrypt$${N}$${tuz.toString("hex")}$${key.toString("hex")}`;
}

export async function sifreDogrula(sifre: string, kayit: string): Promise<boolean> {
  const p = kayit.split("$");
  if (p.length !== 4 || p[0] !== "scrypt") return false;
  const tuz = Buffer.from(p[2], "hex");
  const beklenen = Buffer.from(p[3], "hex");
  const key = await scryptAsync(sifre, tuz);
  return key.length === beklenen.length && timingSafeEqual(key, beklenen);
}

/** Geçerliyse null, değilse kullanıcıya gösterilecek hata. */
export function sifreKontrol(sifre: string): string | null {
  if (sifre.length < 10) return "Şifre en az 10 karakter olmalı.";
  if (sifre.length > 100) return "Şifre en fazla 100 karakter olabilir.";
  if (!/[A-Za-z]/.test(sifre) || !/[0-9]/.test(sifre)) return "Şifre en az bir harf ve bir rakam içermeli.";
  return null;
}
