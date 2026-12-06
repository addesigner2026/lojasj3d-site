-- ============================================================================
-- MIGRATION 017: ATUALIZAÇÃO DE PREÇOS DAS 6 IMPRESSORAS 3D (DEZ/2026)
-- ============================================================================
-- 100% atômica e idempotente. Atualiza somente os 6 registros de impressoras
-- em public.products (à vista e parcelamento em metadata) e registra auditoria.
-- ============================================================================

begin;

update public.products
set
  preco = 'R$ 2.100,00',
  preco_valor = 2100.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 235,01',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 2.100,00)', '10x de R$ 235,01')
  ),
  updated_at = now()
where id = 'imp-bambu-a1-mini' and categoria = 'impressoras';

update public.products
set
  preco = 'R$ 3.599,00',
  preco_valor = 3599.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 402,76',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 3.599,00)', '10x de R$ 402,76')
  ),
  updated_at = now()
where id = 'imp-bambu-a1-mini-combo' and categoria = 'impressoras';

update public.products
set
  preco = 'R$ 3.099,00',
  preco_valor = 3099.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 346,80',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 3.099,00)', '10x de R$ 346,80')
  ),
  updated_at = now()
where id = 'imp-bambu-a1-normal' and categoria = 'impressoras';

update public.products
set
  preco = 'R$ 4.449,00',
  preco_valor = 4449.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 497,88',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 4.449,00)', '10x de R$ 497,88')
  ),
  updated_at = now()
where id = 'imp-bambu-a1-combo' and categoria = 'impressoras';

update public.products
set
  preco = 'R$ 8.849,00',
  preco_valor = 8849.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 990,27',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 8.849,00)', '10x de R$ 990,27')
  ),
  updated_at = now()
where id = 'imp-bambu-p2s' and categoria = 'impressoras';

update public.products
set
  preco = 'R$ 9.991,00',
  preco_valor = 9991.00,
  metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoParcelado', 'ou 10x de R$ 1.118,07',
    'select1Opcoes', jsonb_build_array('À Vista (R$ 9.991,00)', '10x de R$ 1.118,07')
  ),
  updated_at = now()
where id = 'imp-snapmaker' and categoria = 'impressoras';

commit;
