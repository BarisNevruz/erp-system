-- ERP altyapı güncellemesi. CANLIYA HENÜZ UYGULANMADI; onaydan sonra tek seferde çalıştırılır.
-- Yalnızca ekleme yapar: hiçbir tablo, sütun veya kayıt silinmez.
begin;

-- 1) Proje siparişi artık müşteri siparişine bağlıdır; kim, ne zaman, satın alma bilgisi tutulur.
alter table public.project_orders
  add column if not exists customer_order_id uuid references public.customer_orders(id) on delete set null,
  add column if not exists proje_sorumlusu text,
  add column if not exists proje_baslama_tarihi date,
  add column if not exists proje_bitis_tarihi date,
  add column if not exists tedarikci text,
  add column if not exists satin_alma_yapildi boolean not null default false,
  add column if not exists satin_alma_tarihi date;
create index if not exists project_orders_customer_order_idx on public.project_orders(customer_order_id);
alter table public.project_orders drop constraint if exists project_orders_proje_tarih_chk;
alter table public.project_orders add constraint project_orders_proje_tarih_chk
  check (proje_bitis_tarihi is null or proje_baslama_tarihi is null or proje_bitis_tarihi >= proje_baslama_tarihi);

-- 2) Resmi tatiller ve tedarikçiler ortak listelerdir (tatiller önceden yalnız tarayıcıda duruyordu).
create table if not exists public.resmi_tatiller (
  id uuid primary key default gen_random_uuid(),
  tarih date not null unique,
  aciklama text not null,
  yarim_gun boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.tedarikciler (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.resmi_tatiller enable row level security;
alter table public.tedarikciler enable row level security;
revoke all on public.resmi_tatiller, public.tedarikciler from anon, authenticated;
grant all on public.resmi_tatiller, public.tedarikciler to service_role;

-- 3) Eski proje siparişlerinin adındaki imalat numarası üretim kaydıyla tutuyorsa müşteri siparişine bağlanır.
update public.project_orders p
set customer_order_id = t.customer_order_id
from public.production_tracking t
where p.customer_order_id is null
  and substring(p.proje_adi from '^\s*(\d{5,6})') is not null
  and regexp_replace(coalesce(t.uretim_no,''),'\D','','g') = substring(p.proje_adi from '^\s*(\d{5,6})');

-- 4) Karar girişinin eski ayrı mail listesindeki adresler ortak listeye taşınır.
insert into public.mail_contacts (name, email, active)
select coalesce(nullif(btrim(r.ad_soyad),''), r.email), r.email, coalesce(r.aktif, true)
from public.mail_recipients r
where coalesce(r.email,'') <> '' and not exists (select 1 from public.mail_contacts m where lower(m.email)=lower(r.email));

commit;
