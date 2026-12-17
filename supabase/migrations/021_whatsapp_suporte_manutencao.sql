-- 021 — Serviço "Manutenção Corretiva": ficha técnica passa a mostrar o WhatsApp do suporte técnico.
-- Rodar no Supabase (projeto tqeifmettwhwngeyzboh): SQL Editor → New query → colar → Run.

update public.products
set metadata = jsonb_set(metadata, '{fichaTecnica,Suporte}', to_jsonb('WhatsApp do suporte técnico (44) 99872-1835'::text), true)
where id = 'manut-reparo-corretivo';

select id, metadata->'fichaTecnica'->>'Suporte' as suporte from public.products where id = 'manut-reparo-corretivo';
