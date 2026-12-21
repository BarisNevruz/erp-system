/* eslint-disable @typescript-eslint/no-explicit-any */
// Tarayıcı tarafı veritabanı istemcisi.
// Eskiden doğrudan Supabase'e bağlanırdı; artık tüm sorgular /api/db üzerinden sunucuya gider.
// supabase.from("tablo").select().eq()... zincirleri aynen çalışır, sonuç { data, error, count } biçimindedir.

export interface Sonuc<T> {
  data: T | null;
  error: any;
  count: number | null;
  status: number;
}

/** Eski istemcideki gibi: select/insert/update/delete satır dizisi, single/maybeSingle tek satır verir. */
export interface Sorgu<T> extends PromiseLike<Sonuc<T>> {
  select(kolonlar?: string, secenek?: any): Sorgu<T>;
  eq(kolon: string, deger: any): Sorgu<T>;
  neq(kolon: string, deger: any): Sorgu<T>;
  gt(kolon: string, deger: any): Sorgu<T>;
  gte(kolon: string, deger: any): Sorgu<T>;
  lt(kolon: string, deger: any): Sorgu<T>;
  lte(kolon: string, deger: any): Sorgu<T>;
  like(kolon: string, desen: string): Sorgu<T>;
  ilike(kolon: string, desen: string): Sorgu<T>;
  is(kolon: string, deger: any): Sorgu<T>;
  in(kolon: string, degerler: readonly any[]): Sorgu<T>;
  contains(kolon: string, deger: any): Sorgu<T>;
  containedBy(kolon: string, deger: any): Sorgu<T>;
  not(kolon: string, islem: string, deger: any): Sorgu<T>;
  or(kosul: string, secenek?: any): Sorgu<T>;
  filter(kolon: string, islem: string, deger: any): Sorgu<T>;
  match(nesne: Record<string, any>): Sorgu<T>;
  order(kolon: string, secenek?: any): Sorgu<T>;
  limit(sayi: number, secenek?: any): Sorgu<T>;
  range(bas: number, son: number, secenek?: any): Sorgu<T>;
  single(): Sorgu<any>;
  maybeSingle(): Sorgu<any>;
}

export interface Tablo {
  select(kolonlar?: string, secenek?: any): Sorgu<any[]>;
  insert(veri: any, secenek?: any): Sorgu<any[]>;
  update(veri: any, secenek?: any): Sorgu<any[]>;
  upsert(veri: any, secenek?: any): Sorgu<any[]>;
  delete(secenek?: any): Sorgu<any[]>;
}

export interface Istemci {
  from(tablo: string): Tablo;
  auth: {
    getSession(): Promise<{ data: { session: any }; error: any }>;
    signOut(): Promise<{ error: any }>;
  };
}

type Adim = [string, unknown[]];

function sorguYap(tablo: string): any {
  const adimlar: Adim[] = [];
  let sonuc: Promise<any> | null = null;

  const calistir = (): Promise<any> => {
    if (!sonuc) {
      sonuc = fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: tablo, calls: adimlar }),
      })
        .then(async (r) => {
          let j: any = null;
          try {
            j = await r.json();
          } catch {
            /* gövde okunamadı */
          }
          if (j && typeof j === "object" && "error" in j) return j;
          const mesaj =
            r.status === 413
              ? "Veri çok büyük, sunucu kabul etmedi."
              : `Sunucu yanıtı okunamadı (${r.status}).`;
          return { data: null, error: { message: mesaj, details: null, hint: null, code: String(r.status) }, count: null, status: r.status };
        })
        .catch((e) => ({
          data: null,
          error: { message: "Bağlantı hatası: " + String(e?.message ?? e), details: null, hint: null, code: "NETWORK" },
          count: null,
          status: 0,
        }));
    }
    return sonuc;
  };

  const px: any = new Proxy(function () {}, {
    get(_hedef, ozellik) {
      if (typeof ozellik === "symbol") return undefined;
      if (ozellik === "then") return (ok: any, red: any) => calistir().then(ok, red);
      if (ozellik === "catch") return (red: any) => calistir().catch(red);
      if (ozellik === "finally") return (f: any) => calistir().finally(f);
      return (...args: unknown[]) => {
        adimlar.push([ozellik, args]);
        return px;
      };
    },
  });
  return px;
}

export const supabase: Istemci = {
  from: (tablo: string): Tablo => sorguYap(tablo),
  // Oturum artık next-auth ile yönetilir; bu iki çağrı eski kodun bozulmaması için bırakıldı.
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async () => ({ error: null }),
  },
};
