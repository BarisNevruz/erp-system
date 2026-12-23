// Grafik bileşenleri. Yazılar grafiğin üstüne değil, kendi satırına yazılır; böylece çakışma ve taşma olmaz.
// Düzen satır içi stillerle kurulduğu için tema veya Tailwind sürümünden bağımsız aynı görünür.
// Bileşenler durumsuzdur (hook yok): sunucuda ve test ortamında aynı şekilde çizilir.

export type GrafikVeri = { name: string; value: number; color?: string };

export const GRAFIK_RENKLERI = [
  "#60a5fa", "#4ade80", "#f87171", "#fbbf24", "#a78bfa", "#22d3ee",
  "#f472b6", "#a3e635", "#fb923c", "#2dd4bf", "#94a3b8",
];

const sayi = (v: number) => Number(v).toLocaleString("tr-TR");

const KES: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 };

/** Daire dilimi yolu (SVG). Açılar radyan, 0 = saat 12 yönü. */
export function dilimYolu(cx: number, cy: number, R: number, r: number, a0: number, a1: number): string {
  const nokta = (rad: number, a: number) => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
  const buyuk = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = nokta(R, a0);
  const [x1, y1] = nokta(R, a1);
  if (r <= 0) {
    return `M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 ${buyuk} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z`;
  }
  const [x2, y2] = nokta(r, a1);
  const [x3, y3] = nokta(r, a0);
  return (
    `M${x0.toFixed(2)},${y0.toFixed(2)} A${R},${R} 0 ${buyuk} 1 ${x1.toFixed(2)},${y1.toFixed(2)} ` +
    `L${x2.toFixed(2)},${y2.toFixed(2)} A${r},${r} 0 ${buyuk} 0 ${x3.toFixed(2)},${y3.toFixed(2)} Z`
  );
}

type HalkaProps = {
  veri: GrafikVeri[];
  /** "adet", "kg" gibi; imleç bilgisine yazılır */
  birim?: string;
  renkler?: string[];
  /** Eski kullanım için korunur; grafik artık tam pasta çizilir */
  icOran?: number;
  /** Grafiğin altına "Başlık: değer" olarak yazılır */
  merkezBaslik?: string;
  merkezDeger?: string;
  /** true ise grafiğin yanına ayrıca liste de konur (varsayılan: kapalı; isimler zaten dilime çizgiyle bağlı) */
  aciklama?: boolean;
  /** Eski kullanım için korunur */
  boyut?: number;
};

const kisalt = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const yuzde2 = (pay: number) => (pay * 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** %2'nin altındaki küçük dilimleri tek "Diğer" diliminde toplar (en az 2 küçük dilim varsa). Ekran, rapor ve sunum aynı kuralı kullanır. */
export const KUCUK_DILIM_ORANI = 0.02;
export function kucukDilimleriBirlestir(veri: GrafikVeri[]): { dilimler: GrafikVeri[]; birlesen: GrafikVeri[] } {
  const dilimler = veri.filter((d) => Number(d.value) > 0);
  const toplam = dilimler.reduce((t, d) => t + Number(d.value), 0);
  if (toplam <= 0) return { dilimler, birlesen: [] };
  const kucuk = dilimler.filter((d) => Number(d.value) / toplam < KUCUK_DILIM_ORANI && !/^Diğer/i.test(d.name));
  if (kucuk.length < 2) return { dilimler, birlesen: [] };
  const kalan = dilimler.filter((d) => !kucuk.includes(d));
  const kucukToplam = kucuk.reduce((t, d) => t + Number(d.value), 0);
  const mevcut = kalan.findIndex((d) => /^Diğer/i.test(d.name));
  if (mevcut >= 0) {
    kalan[mevcut] = { ...kalan[mevcut], value: Number(kalan[mevcut].value) + kucukToplam };
  } else {
    kalan.push({ name: `Diğer (${kucuk.length})`, value: kucukToplam, color: "#94a3b8" });
  }
  return { dilimler: kalan, birlesen: kucuk };
}

/**
 * Etiket konumları: her etiket kendi diliminin hizasına en yakın yere konur; aynı taraftaki etiketler
 * karşılıklı itilerek birbirine binmez. Çizgiler dilimin dışından çıkıp etiket sütununa gider.
 */
export function pastaEtiketleri(
  pay: number[],
  cx: number,
  cy: number,
  R: number,
  yukseklik: number
) {
  let aci = 0;
  const ham = pay.map((p) => {
    const a0 = aci;
    aci += p * Math.PI * 2;
    const orta = (a0 + aci) / 2;
    return {
      sag: Math.sin(orta) >= 0,
      orta,
      kx: cx + R * Math.sin(orta),
      ky: cy - R * Math.cos(orta),
      ex: cx + (R + 12) * Math.sin(orta),
      ey: cy - (R + 12) * Math.cos(orta),
      ty: cy - (R + 12) * Math.cos(orta),
    };
  });
  const ARA = 19;
  const UST = 14;
  const ALT = yukseklik - 14;
  for (const taraf of [true, false]) {
    const g = ham.filter((h) => h.sag === taraf).sort((a, b) => a.ty - b.ty);
    for (let tur = 0; tur < 400; tur++) {
      let degisti = false;
      for (let i = 1; i < g.length; i++) {
        const acik = g[i].ty - g[i - 1].ty;
        if (acik < ARA - 0.01) {
          const it = (ARA - acik) / 2;
          g[i - 1].ty -= it;
          g[i].ty += it;
          degisti = true;
        }
      }
      if (g.length) {
        if (g[0].ty < UST) { const d = UST - g[0].ty; g.forEach((h) => (h.ty += d)); degisti = true; }
        const son = g[g.length - 1].ty;
        if (son > ALT) { const d = son - ALT; g.forEach((h) => (h.ty -= d)); degisti = true; }
      }
      if (!degisti) break;
    }
  }
  return ham;
}

export function HalkaGrafik({
  veri,
  birim = "",
  renkler = GRAFIK_RENKLERI,
  aciklama = false,
  merkezBaslik,
  merkezDeger,
}: HalkaProps) {
  const { dilimler, birlesen } = kucukDilimleriBirlestir(veri);
  const toplam = dilimler.reduce((t, d) => t + Number(d.value), 0);
  const renk = (d: GrafikVeri, i: number) => d.color || renkler[i % renkler.length];

  if (toplam <= 0) {
    return <p style={{ padding: "24px 4px", fontSize: 13 }}>Gösterilecek veri yok.</p>;
  }

  const W = 780;
  const H = Math.max(320, 120 + Math.ceil(dilimler.length / 2) * 22 + 120);
  const cx = W / 2;
  const cy = H / 2;
  const R = 104;
  const bosluk = dilimler.length > 1 ? 0.012 : 0;
  const paylar = dilimler.map((d) => Number(d.value) / toplam);
  const et = pastaEtiketleri(paylar, cx, cy, R, H);
  const xSag = cx + R + 64;
  const xSol = cx - R - 64;

  let aci = 0;
  const parcalar = dilimler.map((d, i) => {
    const a0 = aci;
    aci += paylar[i] * Math.PI * 2;
    return { d, i, pay: paylar[i], a0, a1: aci };
  });

  return (
    <div style={{ width: "100%", minWidth: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ display: "block", maxWidth: W, margin: "0 auto", height: "auto" }}>
        {parcalar.length === 1 ? (
          <circle cx={cx} cy={cy} r={R} fill={renk(parcalar[0].d, 0)}>
            <title>{`${parcalar[0].d.name}: ${sayi(parcalar[0].d.value)} ${birim} (%100)`}</title>
          </circle>
        ) : (
          parcalar.map((p) => (
            <path key={p.d.name + p.i} d={dilimYolu(cx, cy, R, 0, p.a0 + bosluk / 2, p.a1 - bosluk / 2)} fill={renk(p.d, p.i)}>
              <title>{`${p.d.name}: ${sayi(p.d.value)} ${birim} (%${yuzde2(p.pay)})`}</title>
            </path>
          ))
        )}
        {parcalar.map((p) => {
          const e = et[p.i];
          const bx = e.sag ? xSag : xSol;
          const c = renk(p.d, p.i);
          const yon = e.sag ? -1 : 1;
          return (
            <g key={"e" + p.d.name + p.i}>
              <polyline
                points={`${e.kx.toFixed(1)},${e.ky.toFixed(1)} ${e.ex.toFixed(1)},${e.ey.toFixed(1)} ${(bx + yon * 18).toFixed(1)},${e.ty.toFixed(1)} ${(bx + yon * 4).toFixed(1)},${e.ty.toFixed(1)}`}
                fill="none"
                stroke={c}
                strokeWidth={1.2}
              />
              <text x={bx} y={e.ty + 4.5} textAnchor={e.sag ? "start" : "end"} fontSize={13} fill={c} style={{ fontFamily: "inherit", fontWeight: 600 }}>
                {kisalt(p.d.name, 22)} {yuzde2(p.pay)}%
              </text>
            </g>
          );
        })}
      </svg>
      {birlesen.length > 0 && (
        <p style={{ margin: "2px 0 0", textAlign: "center", fontSize: 11, lineHeight: 1.4 }} className="text-slate-500">
          Diğer içinde ({birlesen.length}): {birlesen.map((d) => `${kisalt(d.name, 24)} %${yuzde2(Number(d.value) / (toplam || 1))}`).join(" · ")}
        </p>
      )}
      {merkezBaslik && merkezDeger !== undefined && (
        <p style={{ margin: "2px 0 0", textAlign: "center", fontSize: 12 }} className="text-slate-600">
          {merkezBaslik}: <b className="text-slate-900">{merkezDeger}</b> {birim}
        </p>
      )}
      {aciklama && (
        <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none", maxHeight: 220, overflowY: "auto" }}>
          {parcalar.map((p) => (
            <li key={p.d.name + p.i} style={{ display: "flex", gap: 8, padding: "2px 0", fontSize: 12 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, flex: "0 0 10px", marginTop: 3, background: renk(p.d, p.i) }} />
              <span style={{ flex: "1 1 0", ...KES }} className="text-slate-800">{p.d.name}</span>
              <b style={{ whiteSpace: "nowrap" }} className="text-slate-900">{sayi(p.d.value)} {birim}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type CubukProps = {
  veri: GrafikVeri[];
  birim?: string;
  /** Veride renk yoksa bütün çubukların rengi */
  renk?: string;
  /** Satır başına yükseklik (px) */
  satirYuksekligi?: number;
};

/** Yatay çubuk grafik: ad solda (uzunsa kesilir), çubuk ortada, değer sağda. Hiçbir yazı çubuğun veya diğer satırın üstüne binmez. */
export function YatayCubuk({ veri, birim = "", renk = "#3b82f6", satirYuksekligi = 26 }: CubukProps) {
  const enBuyuk = Math.max(0, ...veri.map((d) => Number(d.value) || 0));

  if (veri.length === 0) {
    return <p style={{ padding: "24px 4px", fontSize: 13 }}>Gösterilecek veri yok.</p>;
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(70px, 34%) minmax(40px, 1fr) auto",
        columnGap: 10,
        rowGap: 4,
        alignItems: "center",
        width: "100%",
        minWidth: 0,
        maxHeight: 360,
        overflowY: "auto",
        fontSize: 12,
      }}
    >
      {veri.map((d, i) => {
        const v = Number(d.value) || 0;
        const genislik = enBuyuk > 0 ? (v / enBuyuk) * 100 : 0;
        return (
          <div key={d.name + i} style={{ display: "contents" }} title={`${d.name}: ${sayi(v)} ${birim}`}>
            <span style={{ ...KES, height: satirYuksekligi, lineHeight: `${satirYuksekligi}px` }} className="text-slate-800">
              {d.name}
            </span>
            <span style={{ display: "block", height: Math.round(satirYuksekligi * 0.6), borderRadius: 4, overflow: "hidden", background: "rgba(148,163,184,0.18)" }}>
              <span
                style={{
                  display: "block",
                  height: "100%",
                  width: `${v > 0 ? Math.max(genislik, 1.5) : 0}%`,
                  background: d.color || renk,
                  borderRadius: 4,
                }}
              />
            </span>
            <b style={{ whiteSpace: "nowrap", textAlign: "right", lineHeight: `${satirYuksekligi}px` }} className="text-slate-900">
              {sayi(v)} {birim}
            </b>
          </div>
        );
      })}
    </div>
  );
}
