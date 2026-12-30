-- İşi kim, kaç saat yaptı. 30.12.2026 tarihinde canlıya uygulandı. Yalnızca ekleme yapar.
-- Günlük Faaliyet ve kroki girişine yazılan kişi ve saat, tek saat defteri olan production_assignments'a kendiliğinden işlenir.
alter table public.daily_activities
  add column if not exists production_id uuid references public.production_tracking(id) on delete set null,
  add column if not exists uretim_no text,
  add column if not exists stage_name text,
  add column if not exists worker_names text[] not null default '{}',
  add column if not exists kisi_saati numeric check (kisi_saati > 0 and kisi_saati <= 24);
alter table public.production_area_entries
  add column if not exists kisi_saati numeric check (kisi_saati > 0 and kisi_saati <= 24);
alter table public.production_assignments
  add column if not exists faaliyet_id uuid references public.daily_activities(id) on delete cascade,
  add column if not exists alan_kaydi_id uuid references public.production_area_entries(id) on delete cascade;
create index if not exists production_assignments_faaliyet_idx on public.production_assignments(faaliyet_id);
create index if not exists production_assignments_alan_idx on public.production_assignments(alan_kaydi_id);
create index if not exists production_assignments_tarih_idx on public.production_assignments(work_date);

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
  insert into production_assignments (production_id, worker_id, stage_name, work_date, planned_hours, actual_hours, faaliyet_id, alan_kaydi_id)
  select new.production_id,
         (select w.id from production_workers w where btrim(coalesce(nullif(w.full_name, ''), w.name)) = btrim(k.ad) order by w.active desc, w.created_at limit 1),
         new.stage_name, gun, 0, new.kisi_saati,
         case when gunluk then new.id end, case when not gunluk then new.id end
  from (select distinct ad from unnest(coalesce(new.worker_names, '{}')) ad where btrim(ad) <> '') k;
  return null;
end $$;
revoke execute on function public.calisma_saati_esle() from public, anon, authenticated;
create or replace trigger calisma_saati_ekle after insert on public.daily_activities for each row execute function public.calisma_saati_esle();
create or replace trigger calisma_saati_guncelle after update of activity_date, production_id, stage_name, worker_names, kisi_saati on public.daily_activities for each row execute function public.calisma_saati_esle();
create or replace trigger calisma_saati_ekle after insert on public.production_area_entries for each row execute function public.calisma_saati_esle();
create or replace trigger calisma_saati_guncelle after update of entry_date, production_id, stage_name, worker_names, kisi_saati on public.production_area_entries for each row execute function public.calisma_saati_esle();
