/**
 * İmalat Takip aktarımının Supabase'e yazan kısmı.
 * Supabase istemcisini parametre olarak alır, böylece sahte bir istemciyle test edilebilir.
 * Yazma sırası: yeni siparişler -> mevcut siparişlerin güncellemesi -> yeni üretim kayıtları -> mevcut üretim kayıtlarının güncellemesi.
 * Hata olursa ilk hatada durur. Aynı dosya tekrar yüklenirse yazılanlar eşleşir, kalanı devam eder.
 */
import type { AgirlikOp, OrderRec, PlanOp, UnitRec } from "./excel-import";

export type Db = { from: (table: string) => any };

export const orderRef = (r: OrderRec) => r.is_emri_no + "|" + r.siparis_no;

export type Work = {
  orderOps: PlanOp<OrderRec>[];
  unitOps: PlanOp<UnitRec>[];
  /** Yazılacak iş olan toplam sipariş sayısı (sınırdan önce) */
  totalWithWork: number;
  /** Bu çalıştırmada yazılacak sipariş sayısı */
  selectedWithWork: number;
};

/**
 * Bekletilen satırları çıkarır. limit > 0 ise yalnızca ilk `limit` siparişi (Excel sırasıyla) ve onların üretim kayıtlarını seçer.
 * "İş olan" sipariş: kendisi yeni/güncellenecek olan ya da üretim kayıtlarından biri yeni/güncellenecek olan.
 */
export function pickWork(orderOps: PlanOp<OrderRec>[], unitOps: PlanOp<UnitRec>[], limit: number): Work {
  const o = orderOps.filter((x) => !x.held);
  const u = unitOps.filter((x) => !x.held);

  const unitWork = new Set<string>();
  u.forEach((x) => {
    if (x.op !== "same") unitWork.add(x.rec.orderRef);
  });

  const refsWithWork: string[] = [];
  o.forEach((x) => {
    const r = orderRef(x.rec);
    if (x.op !== "same" || unitWork.has(r)) refsWithWork.push(r);
  });

  if (!limit || limit <= 0) {
    return { orderOps: o, unitOps: u, totalWithWork: refsWithWork.length, selectedWithWork: refsWithWork.length };
  }

  const chosen = new Set(refsWithWork.slice(0, limit));
  return {
    orderOps: o.filter((x) => chosen.has(orderRef(x.rec))),
    unitOps: u.filter((x) => chosen.has(x.rec.orderRef)),
    totalWithWork: refsWithWork.length,
    selectedWithWork: chosen.size,
  };
}

export type WriteReport = {
  ok: boolean;
  lines: string[];
  counts: { ordersNew: number; ordersUpdated: number; unitsNew: number; unitsUpdated: number };
};

/** Çakışan ağırlık/malzeme değişiklikleri yalnızca kullanıcı isterse uygulanır. */
export function etkinDegisiklikler<T extends { conflict?: boolean }>(changes: T[], cakismaUygula: boolean): T[] {
  return changes.filter((c) => cakismaUygula || !c.conflict);
}

function toPayload(changes: { field: string; to: unknown }[]) {
  const p: Record<string, unknown> = {};
  changes.forEach((c) => {
    p[c.field] = c.to;
  });
  return p;
}

async function inBatches<T>(items: T[], size: number, fn: (item: T) => Promise<string | null>): Promise<string | null> {
  for (let i = 0; i < items.length; i += size) {
    const results = await Promise.all(items.slice(i, i + size).map(fn));
    const err = results.find((r) => r);
    if (err) return err;
  }
  return null;
}

export async function applyImalat(
  db: Db,
  orderOps: PlanOp<OrderRec>[],
  unitOps: PlanOp<UnitRec>[],
  onStep?: (text: string) => void,
  cakismaUygula = false
): Promise<WriteReport> {
  const counts = { ordersNew: 0, ordersUpdated: 0, unitsNew: 0, unitsUpdated: 0 };
  const idOf = new Map<string, string>();
  orderOps.forEach((x) => {
    if (x.existingId) idOf.set(orderRef(x.rec), x.existingId);
  });

  const stop = (msg: string): WriteReport => ({
    ok: false,
    counts,
    lines: [
      `Hata: ${msg}`,
      `Durdurulduğunda yazılmış olanlar: ${counts.ordersNew} yeni sipariş, ${counts.ordersUpdated} sipariş güncellemesi, ${counts.unitsNew} yeni üretim kaydı, ${counts.unitsUpdated} üretim güncellemesi.`,
      "Aynı dosyayı tekrar yüklerseniz yazılanlar eşleşir, kopya oluşmaz; kalanı devam eder.",
    ],
  });

  try {
    /* 1) yeni siparişler */
    const newOrders = orderOps.filter((x) => x.op === "new");
    for (let i = 0; i < newOrders.length; i += 50) {
      onStep?.(`Yeni siparişler yazılıyor (${Math.min(i + 50, newOrders.length)}/${newOrders.length})`);
      const chunk = newOrders.slice(i, i + 50);
      const rows = chunk.map((x) => ({
        siparis_no: x.rec.siparis_no,
        is_emri_no: x.rec.is_emri_no,
        musteri: x.rec.musteri,
        proje_adi: x.rec.proje_adi,
        urun_tipi: x.rec.urun_tipi,
        adet: x.rec.adet ?? 1,
        siparis_tarihi: x.rec.siparis_tarihi,
        termin_tarihi: x.rec.termin_tarihi,
        toplam_kg: x.rec.toplam_kg,
        siyah_sac_kg: x.rec.siyah_sac_kg,
        hardox_kg: x.rec.hardox_kg,
        mc700_strenx_kg: x.rec.mc700_strenx_kg,
        aluminyum_kg: x.rec.aluminyum_kg,
        crni_kg: x.rec.crni_kg,
        talasli_imalat_kg: x.rec.talasli_imalat_kg,
        diger_kg: x.rec.diger_kg,
        ms: x.rec.ms || null,
        ulke: x.rec.ulke || null,
        sac_kesim_talep_tarihi: x.rec.sac_kesim_talep_tarihi,
        tedarik_termin_tarihi: x.rec.tedarik_termin_tarihi,
        proje_parca_kodu: x.rec.proje_parca_kodu || null,
        plan_baslama_tarihi: x.rec.plan_baslama_tarihi,
        plan_bitis_tarihi: x.rec.plan_bitis_tarihi,
        aciklama: "",
        durum: "Aktif",
      }));
      const { data, error } = await db.from("customer_orders").insert(rows).select("id,siparis_no,is_emri_no");
      if (error) return stop("Sipariş eklenemedi: " + error.message);
      const byKey = new Map<string, string>();
      (data || []).forEach((d: any) => byKey.set(String(d.is_emri_no) + "|" + String(d.siparis_no), String(d.id)));
      for (const x of chunk) {
        const id = byKey.get(orderRef(x.rec));
        if (!id) return stop(`Eklenen siparişin kimliği alınamadı: ${x.rec.is_emri_no} / ${x.rec.siparis_no}`);
        idOf.set(orderRef(x.rec), id);
      }
      counts.ordersNew += chunk.length;
    }

    /* 2) mevcut siparişlerin güncellemesi */
    const updOrders = orderOps
      .filter((x) => x.op === "update" && x.existingId)
      .map((x) => ({ ...x, changes: etkinDegisiklikler(x.changes, cakismaUygula) }))
      .filter((x) => x.changes.length > 0);
    onStep?.(`Mevcut siparişler güncelleniyor (${updOrders.length})`);
    const e2 = await inBatches(updOrders, 5, async (x) => {
      const { error } = await db.from("customer_orders").update(toPayload(x.changes)).eq("id", x.existingId);
      if (error) return "Sipariş güncellenemedi (" + x.rec.siparis_no + "): " + error.message;
      counts.ordersUpdated++;
      return null;
    });
    if (e2) return stop(e2);

    /* 3) yeni üretim kayıtları */
    const newUnits = unitOps.filter((x) => x.op === "new");
    for (let i = 0; i < newUnits.length; i += 100) {
      onStep?.(`Yeni üretim kayıtları yazılıyor (${Math.min(i + 100, newUnits.length)}/${newUnits.length})`);
      const chunk = newUnits.slice(i, i + 100);
      const rows: Record<string, unknown>[] = [];
      for (const x of chunk) {
        const oid = idOf.get(x.rec.orderRef);
        if (!oid) return stop(`Üretim kaydının siparişi bulunamadı: ${x.rec.uretim_no}`);
        rows.push({
          project_id: oid,
          customer_order_id: oid,
          uretim_no: x.rec.uretim_no,
          uretim_durumu: x.rec.uretim_durumu,
          uretim_yuzdesi: x.rec.uretim_yuzdesi ?? 0,
          son_asama: "",
          sorumlu: "",
          notlar: "",
          baslama_tarihi: x.rec.baslama_tarihi,
          bitis_tarihi: x.rec.bitis_tarihi,
        });
      }
      const { error } = await db.from("production_tracking").insert(rows);
      if (error) return stop("Üretim kaydı eklenemedi: " + error.message);
      counts.unitsNew += chunk.length;
    }

    /* 4) mevcut üretim kayıtlarının güncellemesi */
    const updUnits = unitOps.filter((x) => x.op === "update" && x.existingId);
    onStep?.(`Mevcut üretim kayıtları güncelleniyor (${updUnits.length})`);
    const e4 = await inBatches(updUnits, 5, async (x) => {
      const { error } = await db.from("production_tracking").update(toPayload(x.changes)).eq("id", x.existingId);
      if (error) return "Üretim kaydı güncellenemedi (" + x.rec.uretim_no + "): " + error.message;
      counts.unitsUpdated++;
      return null;
    });
    if (e4) return stop(e4);
  } catch (err: any) {
    return stop(err?.message || String(err));
  }

  return {
    ok: true,
    counts,
    lines: [
      `Siparişler: ${counts.ordersNew} eklendi, ${counts.ordersUpdated} güncellendi.`,
      `Üretim kayıtları: ${counts.unitsNew} eklendi, ${counts.unitsUpdated} güncellendi.`,
    ],
  };
}


/** Ağırlık Detayı: yalnız mevcut siparişleri günceller. */
export async function applyAgirlik(db: Db, ops: AgirlikOp[], onStep?: (text: string) => void, cakismaUygula = false): Promise<WriteReport> {
  const counts = { ordersNew: 0, ordersUpdated: 0, unitsNew: 0, unitsUpdated: 0 };
  const list = ops
    .filter((x) => x.op === "update" && x.existingId)
    .map((x) => ({ ...x, changes: etkinDegisiklikler(x.changes, cakismaUygula) }))
    .filter((x) => x.changes.length > 0);
  onStep?.(`Ağırlıklar güncelleniyor (${list.length})`);
  const err = await inBatches(list, 5, async (x) => {
    const { error } = await db.from("customer_orders").update(toPayload(x.changes)).eq("id", x.existingId);
    if (error) return `Ağırlık güncellenemedi (${x.rec.is_emri_no}): ${error.message}`;
    counts.ordersUpdated++;
    return null;
  });
  if (err) {
    return {
      ok: false,
      counts,
      lines: [`Hata: ${err}`, `Durdurulduğunda ${counts.ordersUpdated} sipariş güncellenmişti. Aynı dosyayı tekrar yüklerseniz kalanı devam eder.`],
    };
  }
  return { ok: true, counts, lines: [`Ağırlıklar: ${counts.ordersUpdated} sipariş güncellendi.`] };
}
