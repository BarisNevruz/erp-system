-- Firma ziyareti kayıtları (yeni tablo; mevcut hiçbir tabloya dokunmaz)
create table if not exists public.firma_ziyaretleri (
  id uuid primary key default gen_random_uuid(),
  ziyaret_no text,
  firma_adi text not null,
  ziyaret_tarihi date not null default current_date,
  baslangic_saati text,
  bitis_saati text,
  ziyaret_turu text default 'Müşteri',
  ziyaret_yeri text,
  ziyaret_amaci text,
  firma_yetkilisi text,
  yetkili_unvani text,
  yetkili_telefon text,
  yetkili_mail text,
  katilanlar text,
  gorusme_ozeti text,
  alinan_kararlar text,
  aksiyonlar text,
  sonraki_ziyaret date,
  durum text default 'Planlandı',
  olusturan text,
  created_at timestamptz not null default now()
);
create index if not exists firma_ziyaretleri_tarih_idx on public.firma_ziyaretleri (ziyaret_tarihi desc);
-- Diğer tablolar gibi tarayıcıdan doğrudan değil, yalnız /api/db üzerinden erişilir.
alter table public.firma_ziyaretleri enable row level security;
