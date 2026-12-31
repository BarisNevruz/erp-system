// Kılavuz ekran görüntüleri için tamamen uydurma veri. Gerçek müşteri, kişi veya sipariş İÇERMEZ (depo herkese açık).
import fs from "node:fs";
let n = 0;
const id = () => "00000000-0000-4000-8000-" + String(++n).padStart(12, "0");
const T = {};
for (const t of ["customer_orders","production_tracking","production_plan_tasks","daily_activities","meeting_decisions","customer_list","product_types","project_orders","sac_siparisleri","ek_kesimler","production_workers","production_progress","production_projects","production_assignments","production_area_entries","mail_contacts","mail_groups","mail_recipients","whatsapp_contacts","whatsapp_groups","profiles","degisiklik_gecmisi","kaynakli_hesaplar","profil_kesim_hesaplar","resmi_tatiller","tedarikciler","firma_ziyaretleri","firma_ziyaret_dosyalari","toplanti_kayitlari"]) T[t] = [];
const ekle = (t, r) => { r = { id: id(), created_at: "2026-12-01T08:00:00Z", ...r }; T[t].push(r); return r; };
const ASAMA = ["Şase Kanat Montajı","Şase Kanat Kaynağı","Genel Montaj","Genel Kaynak","Aksesuar Montajı","Aksesuar Kaynağı","Taşlama Temizlik","Kumlama","Metalizasyon","Astarlama","Boyama","Konfor Montajı","Sevk"];
const M = ["Örnek Nakliyat", "Deneme Lojistik", "Kuzey Treyler", "Ege Taşıma", "Mavi Filo"];
M.forEach((name) => ekle("customer_list", { name, active: true }));
const U = ["Römork", "Platform", "Konteyner Taşıyıcı", "Lowbed"];
U.forEach((name) => ekle("product_types", { name, active: true }));
["Örnek Lazer", "Deneme Büküm", "Kuzey Sac"].forEach((name) => ekle("tedarikciler", { name, active: true }));
const K = [["Ayşe Örnek", "Proje", 1], ["Can Deneme", "Proje", 1], ["Deniz Örnek", "Kaynak", 0], ["Ece Deneme", "Montaj", 0], ["Kaan Örnek", "Boya", 0], ["Selin Deneme", "Kalite", 1]].map(([a, b, y]) => ekle("production_workers", { full_name: a, name: a, department: b, active: true, beyaz_yaka: !!y, mavi_yaka: !y }));
K.slice(0, 4).forEach((k, i) => ekle("mail_contacts", { name: k.name, email: `kisi${i + 1}@ornek.com`, active: true }));
T.mail_groups.push({ id: 1, group_name: "Yönetim", to_mail: "kisi1@ornek.com", cc_mail: "kisi2@ornek.com", active: true, created_at: "2026-12-01T08:00:00Z" });
T.whatsapp_groups.push({ id: 1, group_name: "Yönetim", link: "https://chat.whatsapp.com/ORNEK", active: true, created_at: "2026-12-01T08:00:00Z" });
T.whatsapp_contacts.push({ id: 1, name: "Ayşe Örnek", phone: "905000000000", active: true, created_at: "2026-12-01T08:00:00Z" });
[["Örnek Yönetici", "yonetici@ornek.com", "Yönetici"], ["Ayşe Örnek", "muhendis@ornek.com", "Mühendis"], ["Deniz Örnek", "operator@ornek.com", "Operatör"]].forEach(([full_name, email, role], i) => T.profiles.push({ id: i + 1, full_name, email, role, active: true, yetkiler: null, created_at: "2026-12-01T08:00:00Z" }));
[["2027-01-01", "Yılbaşı"], ["2027-04-23", "Ulusal Egemenlik ve Çocuk Bayramı"], ["2027-05-01", "Emek ve Dayanışma Günü"], ["2027-05-19", "Atatürk'ü Anma, Gençlik ve Spor Bayramı"], ["2026-10-29", "Cumhuriyet Bayramı"]].forEach(([tarih, aciklama]) => ekle("resmi_tatiller", { tarih, aciklama, yarim_gun: false }));
// [imalat no, müşteri, ürün, adet, sipariş t., termin, ülke, sac, mc700, kapanan aşama sayıları | null=proje yok, satın alma]
const S = [
  ["26901", 0, 0, 2, "2026-09-10", "2026-11-20", "Türkiye", 2400, 900, [13, 13], 1],
  ["26910", 1, 1, 3, "2026-10-05", "2026-12-20", "İtalya", 3600, 1500, [13, 9, 6], 1],
  ["26920", 2, 2, 2, "2026-10-22", "2027-01-15", "Almanya", 1800, 4200, [5, 3], 1],
  ["26930", 3, 3, 1, "2026-11-03", "2027-01-30", "Türkiye", 5200, 0, [-1], 1],
  ["26940", 4, 0, 2, "2026-11-18", "2027-02-10", "Fransa", 2200, 800, [-1, -1], 0],
  ["26950", 0, 1, 1, "2026-12-08", "2027-02-25", "Türkiye", 1700, 600, null, 0],
  ["26960", 2, 3, 2, "2026-12-15", "2027-03-12", "Almanya", 6100, 300, null, 0],
];
S.forEach(([no, m, u, adet, st, tt, ulke, sac, mc, as, sa], i) => {
  const proje = `Örnek Proje ${i + 1}`;
  const o = ekle("customer_orders", { siparis_no: no, is_emri_no: `STR2690${i + 1}`, musteri: M[m], proje_adi: proje, urun_tipi: U[u], adet, siparis_tarihi: st, termin_tarihi: tt, durum: "Aktif", ulke, ms: "M", siyah_sac_kg: sac, mc700_strenx_kg: mc || null, toplam_kg: sac + mc, aciklama: "" });
  if (!as) return;
  ekle("project_orders", { customer_order_id: o.id, proje_siparis_tarihi: st, termin_tarihi: i === 4 ? "2026-12-22" : tt, proje_adi: proje, urun_tipi: U[u], urun_adeti: adet, musteri_adi: M[m], siyah_sac_kg: sac, mc700_strenx_kg: mc, hardox_kg: 0, aluminyum_kg: 0, crni_kg: 0, talasli_imalat_kg: 120, toplam_malzeme_kg: sac + mc + 120, tamamlanma_yuzdesi: as[0] === 13 ? 100 : 0, proje_sorumlusu: K[i % 2].name, proje_baslama_tarihi: st, proje_bitis_tarihi: i === 4 ? null : st.slice(0, 8) + String(Number(st.slice(8)) + 4).padStart(2, "0"), tedarikci: T.tedarikciler[i % 3].name, satin_alma_yapildi: !!sa, satin_alma_tarihi: sa ? st : null });
  as.forEach((k, j) => {
    const y = k < 0 ? 0 : Math.round((k / 13) * 100);
    const p = ekle("production_tracking", { customer_order_id: o.id, project_id: null, uretim_no: String(Number(no) + j), uretim_durumu: k < 0 ? "Beklemede" : k === 13 ? "Tamamlandı" : "Devam Ediyor", uretim_yuzdesi: y, son_asama: k > 0 ? ASAMA[k - 1] : "", sorumlu: k > 0 ? K[2 + (j % 3)].name : "", notlar: "", baslama_tarihi: k < 0 ? null : tt.slice(0, 5) === "2027-" ? "2026-12-01" : "2026-11-02", bitis_tarihi: k === 13 ? "2026-12-10" : null });
    for (let a = 0; a < k; a++) ekle("production_plan_tasks", { production_id: p.id, uretim_no: p.uretim_no, stage_name: ASAMA[a], start_date: "2026-12-02", end_date: "2026-12-02", completed: true, durum: a === 8 ? "Yapılmadı" : "Yapıldı" });
  });
});
T.degisiklik_gecmisi.push({ id: 1, zaman: "2026-12-28T09:15:00Z", tablo: "customer_orders", kayit_id: T.customer_orders[1].id, islem: "güncelleme", kullanici: "muhendis@ornek.com", ozet: "26910 Örnek Proje 2", degisenler: { termin_tarihi: { eski: "2026-12-10", yeni: "2026-12-20" } }, eski: null });
const p = T.production_tracking.filter((x) => x.uretim_durumu === "Devam Ediyor");
[["2026-12-26", 0, 8], ["2026-12-26", 1, 6], ["2026-12-27", 0, 5], ["2026-10-29", 2, 8], ["2026-12-28", 1, 9]].forEach(([work_date, i, h]) => ekle("production_assignments", { production_id: p[i].id, worker_id: K[2 + i].id, stage_name: "Genel Kaynak", is_kolu: ["Kaynakçı", "Montajcı", "Boyacı"][i], work_date, planned_hours: h, actual_hours: h }));
[["Örnek Proje 2 boya planı netleştirilecek", "Kritik", "2026-12-18", "Devam Ediyor", 4], ["Örnek Lazer ile yeni termin konuşulacak", "Yüksek", "2027-01-08", "Bekliyor", 0], ["Montaj alanı düzenlenecek", "Normal", "2026-12-12", "Tamamlandı", 3]].forEach(([karar_maddesi, oncelik, termin_tarihi, durum, k]) => ekle("meeting_decisions", { toplanti_no: "TPL-2026-010", toplanti_tarihi: "2026-12-24", toplanti_turu: "Haftalık", toplanti_yeri: "Toplantı Odası", karar_maddesi, oncelik, termin_tarihi, durum, sorumlu_kisi: K[k].name, birim: K[k].department, yonetici_notu: "" }));
["Örnek Proje 3 şase kaynağına devam edildi.", "Örnek Proje 2 ikinci araç kumlamaya gönderildi.", "Kaynak makinesi bakımı yapıldı."].forEach((activity_text, i) => ekle("daily_activities", { activity_date: "2026-12-29", item_no: i + 1, activity_text, created_by: "Örnek Yönetici", ...(i < 2 ? { production_id: p[i].id, uretim_no: p[i].uretim_no, stage_name: ["Genel Kaynak", "Kumlama"][i], is_kolu: ["Kaynakçı", "Kumlamacı"][i], worker_names: [[K[2].name, K[3].name], [K[4].name]][i], kisi_saati: [4, 6][i] } : {}) }));
T.daily_activities.filter((x) => x.kisi_saati).forEach((x) => x.worker_names.forEach((ad) => ekle("production_assignments", { production_id: x.production_id, worker_id: K.find((k) => k.name === ad).id, stage_name: x.stage_name, is_kolu: x.is_kolu, work_date: x.activity_date, planned_hours: 0, actual_hours: x.kisi_saati, faaliyet_id: x.id })));
[["2026-10-07", 1], ["2026-10-26", 2]].forEach(([mail_tarihi, i]) => { const o = T.customer_orders[i]; ekle("sac_siparisleri", { mail_tarihi, musteri: o.musteri, siparis: o.proje_adi, arac_adedi: o.adet, imalat_no: o.siparis_no, siyah_sac_kg: o.siyah_sac_kg, mc700_strenx_kg: o.mc700_strenx_kg, toplam_kg: o.toplam_kg, is_emri_no: o.is_emri_no, customer_order_id: o.id }); });
ekle("ek_kesimler", { mail_tarihi: "2026-10-12", proje: "Örnek Proje 2", parca: "Örnek lama", adet_metni: "4", adet: 4, kalinlik_malzeme: "12 mm" });
ekle("toplanti_kayitlari", { toplanti_no: "TPL-2026-010", toplanti_tarihi: "2026-12-24", toplanti_turu: "Üretim Toplantısı", toplanti_yeri: "Toplantı Odası", katilanlar: "Ayşe Örnek-Deniz Örnek", onay_alindi: true, sure_sn: 32, durum: "Metin hazır", olusturan: "yonetici@ornek.com", konusanlar: { "1-1": "Ayşe Örnek" }, satirlar: [{ b: 0, k: "1-1", m: "Örnek Proje 2 boya planı ne durumda?" }, { b: 6, k: "1-2", m: "İkinci araç kumlamada, boya planı cuma günü çıkar." }, { b: 14, k: "1-1", m: "Boya planı cuma gününe kadar netleşsin." }] });
fs.mkdirSync(import.meta.dirname + "/cikti", { recursive: true });
fs.writeFileSync(import.meta.dirname + "/cikti/ornek-tohum.json", JSON.stringify(T));
