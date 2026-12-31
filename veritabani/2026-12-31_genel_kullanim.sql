-- Genel kullanım: iş emri ve sipariş no'su olmayan, kendi atölyemiz için verilen sac siparişleri. Yalnızca ekleme yapar.
alter table public.sac_siparisleri add column if not exists kullanim text check (kullanim in ('genel'));
-- Daha önce ATÖLYE adıyla girilmiş, siparişi olmayan kayıtlar da bu başlık altında görünür. Diğer alanları değişmez.
update public.sac_siparisleri set kullanim = 'genel' where musteri = 'ATÖLYE' and customer_order_id is null and imalat_no is null and is_emri_no is null and kullanim is null;
