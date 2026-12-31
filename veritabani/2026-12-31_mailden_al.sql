-- Mailden Al: sipariş ve sac siparişinin geldiği mail saklanır. Yalnızca ekleme yapar.
create table if not exists public.mail_kayitlari (
  id uuid primary key default gen_random_uuid(),
  kimlik text not null unique check (btrim(kimlik) <> ''),
  tur text not null check (tur in ('siparis', 'sac')),
  konu text, gonderen text, gonderen_adres text, mail_tarihi date, metin text, ekler text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.mail_kayitlari enable row level security;
revoke all on public.mail_kayitlari from anon, authenticated;
grant all on public.mail_kayitlari to service_role;
alter table public.customer_orders add column if not exists mail_id uuid references public.mail_kayitlari(id) on delete set null;
alter table public.sac_siparisleri add column if not exists mail_id uuid references public.mail_kayitlari(id) on delete set null;
-- Siparişi henüz açılmamış sac siparişi proje adıyla (TMT-26) bekler.
alter table public.sac_siparisleri add column if not exists proje_kodu text;
-- Termin her siparişte bilinmiyor; yazılmamışsa boş kalır.
alter table public.project_orders alter column termin_tarihi drop not null;
