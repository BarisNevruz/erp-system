-- Fazla mesai: kişi başı günde 9 saati aşan süre; cumartesi, pazar ve resmi tatilde sürenin tamamı. Yalnızca ekleme yapar.
-- Yarım gün tatilde (arife) 4,5 saati aşan süre mesaidir. actual_hours değişmez, fazla_mesai onun içindeki mesai payıdır.
alter table public.production_assignments add column if not exists fazla_mesai numeric not null default 0;

-- Bir günün mesaisini yeniden hesaplar. Kişinin o günkü bütün girişleri birlikte sayılır, 9 saati aşan kısım en son girilen işe yazılır.
create or replace function public.mesai_hesapla(p_gun date) returns void language plpgsql set search_path = public, pg_temp as $$
declare sinir numeric;
begin
  if p_gun is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('fazla_mesai'), p_gun - date '2000-01-01');
  sinir := case
    when exists (select 1 from resmi_tatiller where tarih = p_gun and not coalesce(yarim_gun, false)) or extract(isodow from p_gun) in (6, 7) then 0
    when exists (select 1 from resmi_tatiller where tarih = p_gun) then 4.5
    else 9 end;
  with h as (
    select a.id, coalesce(a.actual_hours, 0) saat, case when a.worker_id is null then greatest(coalesce(a.kisi_sayisi, 1), 1) else 1 end kisi,
      sum(coalesce(a.actual_hours, 0)) over (partition by coalesce(a.worker_id, a.id)
        order by coalesce(f.created_at at time zone 'UTC', e.created_at, a.created_at), f.item_no, a.id rows unbounded preceding) birikim
    from production_assignments a
    left join daily_activities f on f.id = a.faaliyet_id
    left join production_area_entries e on e.id = a.alan_kaydi_id
    where a.work_date = p_gun
  ), y as (select id, greatest(0, least(saat, birikim - sinir * kisi)) mesai from h)
  update production_assignments a set fazla_mesai = y.mesai from y where y.id = a.id and a.fazla_mesai is distinct from y.mesai;
end $$;

create or replace function public.mesai_esle() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'resmi_tatiller' then
    if tg_op <> 'INSERT' then perform mesai_hesapla(old.tarih); end if;
    if tg_op <> 'DELETE' then perform mesai_hesapla(new.tarih); end if;
    return null;
  end if;
  -- Personel silinince (worker_id boşalır) geçmiş mesai aynen kalır.
  if tg_op = 'UPDATE' then
    if new.worker_id is null and old.worker_id is not null then return null; end if;
  end if;
  if tg_op <> 'INSERT' then perform mesai_hesapla(old.work_date); end if;
  if tg_op = 'INSERT' then perform mesai_hesapla(new.work_date);
  elsif tg_op = 'UPDATE' then if new.work_date is distinct from old.work_date then perform mesai_hesapla(new.work_date); end if; end if;
  return null;
end $$;
revoke all on function public.mesai_hesapla(date) from public, anon, authenticated;
revoke all on function public.mesai_esle() from public, anon, authenticated;
grant execute on function public.mesai_hesapla(date), public.mesai_esle() to service_role;

create or replace trigger mesai_esle after insert or delete or update of work_date, actual_hours, worker_id, kisi_sayisi on public.production_assignments for each row execute function public.mesai_esle();
create or replace trigger mesai_esle after insert or delete or update of tarih, yarim_gun on public.resmi_tatiller for each row execute function public.mesai_esle();

-- Önceki saatler de aynı kuralla işlenir.
select public.mesai_hesapla(g) from (select distinct work_date g from public.production_assignments) t;
