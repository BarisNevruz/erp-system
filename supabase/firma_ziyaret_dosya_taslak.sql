-- Firma ziyareti: taslak kaydı + fotoğraf/belge ekleri (yalnızca ekleme; mevcut kayıtlara dokunmaz)
alter table public.firma_ziyaretleri add column if not exists taslak boolean not null default false;

create table if not exists public.firma_ziyaret_dosyalari (
  id uuid primary key default gen_random_uuid(),
  ziyaret_id uuid not null references public.firma_ziyaretleri(id) on delete cascade,
  dosya_yolu text not null,
  dosya_adi text not null,
  icerik_turu text,
  boyut bigint,
  yukleyen text,
  created_at timestamptz not null default now()
);
create index if not exists firma_ziyaret_dosyalari_ziyaret_idx on public.firma_ziyaret_dosyalari (ziyaret_id);
alter table public.firma_ziyaret_dosyalari enable row level security;

-- Özel (herkese açık olmayan) dosya klasörü. Erişim yalnız sunucu üzerinden, süreli bağlantıyla.
insert into storage.buckets (id, name, public, file_size_limit)
values ('ziyaret-dosyalari', 'ziyaret-dosyalari', false, 5242880)
on conflict (id) do nothing;
