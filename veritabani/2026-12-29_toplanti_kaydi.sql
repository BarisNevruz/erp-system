-- Toplantı ses kaydı. 29.12.2026 tarihinde canlıya uygulandı. Yalnızca ekleme yapar.
begin;
create table if not exists public.toplanti_kayitlari (
  id uuid primary key default gen_random_uuid(),
  toplanti_no text not null,
  toplanti_tarihi date not null default current_date,
  toplanti_turu text,
  toplanti_yeri text,
  katilanlar text,
  onay_alindi boolean not null default false,
  onay_zamani timestamptz,
  olusturan text,
  sure_sn integer not null default 0,
  durum text not null default 'Metin yok',
  parcalar jsonb not null default '[]'::jsonb,   -- her ses parçasının sunucudaki yeri ve durumu
  satirlar jsonb not null default '[]'::jsonb,   -- [{b: saniye, k: konuşan, m: metin, karar: true}]
  konusanlar jsonb not null default '{}'::jsonb, -- {"1-1": "Ad Soyad"}
  created_at timestamptz not null default now()
);
create index if not exists toplanti_kayitlari_tarih_idx on public.toplanti_kayitlari (toplanti_tarihi desc);
alter table public.toplanti_kayitlari enable row level security;
revoke all on public.toplanti_kayitlari from anon, authenticated;
grant all on public.toplanti_kayitlari to service_role;
-- Ses, metne çevrilene kadar bu özel klasörde durur, sonra silinir.
insert into storage.buckets (id, name, public, file_size_limit)
values ('toplanti-sesleri', 'toplanti-sesleri', false, 52428800) on conflict (id) do nothing;
commit;
