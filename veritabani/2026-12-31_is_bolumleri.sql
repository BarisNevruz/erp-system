-- İş bölümleri (kaynakçı, boyacı…) ve bölüm bazında adam-saat. Yalnızca ekleme yapar.
create table if not exists public.is_kollari (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.is_kollari enable row level security;
revoke all on public.is_kollari from anon, authenticated;
grant all on public.is_kollari to service_role;
insert into public.is_kollari (name) values
  ('Kaynakçı'), ('Boyacı'), ('Montajcı'), ('Konfor Montajcı'), ('Elektrikçi'), ('Frenci'), ('Robot Kaynak Operatörü'),
  ('Abkant Operatörü'), ('Kumlamacı'), ('Kaliteci'), ('Depocu'), ('Üretim Mühendisi'), ('Fabrika Müdürü'), ('Üretim Müdürü'),
  ('Proje Mühendisi'), ('İK'), ('Satınalma'), ('Ustabaşı'), ('Tornacı'), ('Testereci'), ('Dış Hizmet Alım')
on conflict (name) do nothing;

-- Bölümün adı değişirse eski kayıtlarda da değişir; kullanılmış bölüm silinemez, pasif yapılır.
alter table public.daily_activities
  add column if not exists is_kolu text references public.is_kollari(name) on update cascade on delete restrict,
  add column if not exists kisi_sayisi integer check (kisi_sayisi between 1 and 500);
alter table public.production_area_entries
  add column if not exists is_kolu text references public.is_kollari(name) on update cascade on delete restrict,
  add column if not exists kisi_sayisi integer check (kisi_sayisi between 1 and 500);
alter table public.production_assignments
  add column if not exists is_kolu text references public.is_kollari(name) on update cascade on delete restrict,
  add column if not exists kisi_sayisi integer;

create or replace function public.calisma_saati_esle() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  gunluk boolean := tg_table_name = 'daily_activities';
  gun date;
begin
  if gunluk then
    delete from production_assignments where faaliyet_id = new.id;
    gun := coalesce(new.activity_date, current_date);
  else
    delete from production_assignments where alan_kaydi_id = new.id;
    gun := coalesce(new.entry_date, current_date);
  end if;
  if new.kisi_saati is null then return null; end if;
  insert into production_assignments (production_id, worker_id, stage_name, is_kolu, work_date, planned_hours, actual_hours, faaliyet_id, alan_kaydi_id)
  select new.production_id,
         (select w.id from production_workers w where btrim(coalesce(nullif(w.full_name, ''), w.name)) = btrim(k.ad) order by w.active desc, w.created_at limit 1),
         new.stage_name, new.is_kolu, gun, 0, new.kisi_saati,
         case when gunluk then new.id end, case when not gunluk then new.id end
  from (select distinct ad from unnest(coalesce(new.worker_names, '{}')) ad where btrim(ad) <> '') k;
  -- Kişi adı yoksa (dış hizmet gibi) kişi sayısı x saat tek satır yazılır.
  if not found and new.kisi_sayisi is not null then
    insert into production_assignments (production_id, stage_name, is_kolu, work_date, planned_hours, actual_hours, kisi_sayisi, faaliyet_id, alan_kaydi_id)
    values (new.production_id, new.stage_name, new.is_kolu, gun, 0, new.kisi_saati * new.kisi_sayisi, new.kisi_sayisi,
            case when gunluk then new.id end, case when not gunluk then new.id end);
  end if;
  return null;
end $$;
create or replace trigger calisma_saati_guncelle after update of activity_date, production_id, stage_name, worker_names, kisi_saati, is_kolu, kisi_sayisi on public.daily_activities for each row execute function public.calisma_saati_esle();
create or replace trigger calisma_saati_guncelle after update of entry_date, production_id, stage_name, worker_names, kisi_saati, is_kolu, kisi_sayisi on public.production_area_entries for each row execute function public.calisma_saati_esle();
