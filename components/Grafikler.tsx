// Grafik bileşenleri. Yazılar grafiğin üstüne değil, kendi satırına yazılır; böylece çakışma ve taşma olmaz.
// Düzen satır içi stillerle kurulduğu için tema veya Tailwind sürümünden bağımsız aynı görünür.
// Bileşenler durumsuzdur (hook yok): sunucuda ve test ortamında aynı şekilde çizilir.

export type GrafikVeri = { name: string; value: number; color?: string };

export const GRAFIK_RENKLERI = [
  "#60a5fa", "#4ade80", "#f87171", "#fbbf24", "#a78bfa", "#22d3ee",
  "#f472b6", "#a3e635", "#fb923c", "#2dd4bf", "#94a3b8",
];

const sayi = (v: number) => Number(v).toLocaleString("tr-TR");
const yuzde = (pay: number) => (pay > 0 && pay < 0.005 ? "<1" : String(Math.round(pay * 100)));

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
  /** "adet", "kg" gibi; değerin yanına yazılır */
  birim?: string;
  renkler?: string[];
  /** 0 = tam pasta, 0.6 = halka */
  icOran?: number;
  /** Halkanın ortasına yazılacak küçük başlık ve değer */
  merkezBaslik?: string;
  merkezDeger?: string;
  /** false ise yalnız halka çizilir (açıklama listesini sayfa kendisi gösterir) */
  aciklama?: boolean;
  /** Halkanın en büyük genişliği (px) */
  boyut?: number;
};

export function HalkaGrafik({
  veri,
  birim = "",
  renkler = GRAFIK_RENKLERI,
  icOran = 0.58,
  merkezBaslik,
  merkezDeger,
  aciklama = true,
  boyut = 190,
}: HalkaProps) {
  const dilimler = veri.filter((d) => Number(d.value) > 0);
  const toplam = dilimler.reduce((t, d) => t + Number(d.value), 0);
  const renk = (d: GrafikVeri, i: number) => d.color || renkler[i % renkler.length];

  const cx = 100;
  const cy = 100;
  const R = 96;
  const r = R * icOran;
  const bosluk = dilimler.length > 1 ? 0.012 : 0;

  let aci = 0;
  const parcalar = dilimler.map((d, i) => {
    const pay = Number(d.value) / toplam;
    const a0 = aci;
    const a1 = aci + pay * Math.PI * 2;
    aci = a1;
    return { d, i, pay, a0, a1 };
  });

  if (toplam <= 0) {
    return <p style={{ padding: "24px 4px", fontSize: 13 }}>Gösterilecek veri yok.</p>;
  }

  const ortaMetin = merkezDeger !== undefined ? merkezDeger : undefined;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, width: "100%", minWidth: 0 }}>
      <div
        style={{
          position: "relative",
          flex: "0 0 auto",
          width: `min(100%, ${boyut}px)`,
          aspectRatio: "1 / 1",
          margin: "0 auto",
        }}
      >
        <svg viewBox="0 0 200 200" width="100%" height="100%" role="img" style={{ display: "block", maxWidth: "100%" }}>
          {parcalar.length === 1 ? (
            <path
              d={`${dilimYolu(cx, cy, R, r, 0, Math.PI - 0.0001)} ${dilimYolu(cx, cy, R, r, Math.PI + 0.0001, Math.PI * 2 - 0.0001)}`}
              fill={renk(parcalar[0].d, 0)}
              fillRule="evenodd"
            >
              <title>{`${parcalar[0].d.name}: ${sayi(parcalar[0].d.value)} ${birim} (%100)`}</title>
            </path>
          ) : (
            parcalar.map((p) => (
              <path
                key={p.d.name + p.i}
                d={dilimYolu(cx, cy, R, r, p.a0 + bosluk / 2, p.a1 - bosluk / 2)}
                fill={renk(p.d, p.i)}
              >
                <title>{`${p.d.name}: ${sayi(p.d.value)} ${birim} (%${yuzde(p.pay)})`}</title>
              </path>
            ))
          )}
        </svg>

        {icOran > 0.3 && (merkezBaslik || ortaMetin) && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
              textAlign: "center",
              padding: "0 22%",
            }}
          >
            {merkezBaslik && <span style={{ fontSize: 11, lineHeight: 1.2, ...KES, maxWidth: "100%" }} className="text-slate-600">{merkezBaslik}</span>}
            {ortaMetin && <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2, ...KES, maxWidth: "100%" }} className="text-slate-900">{ortaMetin}</span>}
          </div>
        )}
      </div>

      {aciklama && (
        <ul
          style={{
            flex: "1 1 170px",
            minWidth: 0,
            maxWidth: 460,
            maxHeight: 220,
            overflowY: "auto",
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {parcalar.map((p) => (
            <li
              key={p.d.name + p.i}
              title={`${p.d.name}: ${sayi(p.d.value)} ${birim}`}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 0", fontSize: 12 }}
            >
              <span style={{ width: 10, height: 10, borderRadius: 2, flex: "0 0 10px", background: renk(p.d, p.i) }} />
              <span style={{ flex: "1 1 0", ...KES }} className="text-slate-800">{p.d.name}</span>
              <b style={{ flex: "0 0 auto", whiteSpace: "nowrap" }} className="text-slate-900">
                {sayi(p.d.value)} {birim}
              </b>
              <span style={{ flex: "0 0 34px", textAlign: "right", whiteSpace: "nowrap" }} className="text-slate-600">
                %{yuzde(p.pay)}
              </span>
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
