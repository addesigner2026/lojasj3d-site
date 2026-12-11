-- ============================================================================
-- MIGRATION 018: Atualização de preços PIX e Cartão (10x) das Impressoras 3D
-- Idempotente — segura para executar mais de uma vez no Supabase SQL Editor
-- ============================================================================

BEGIN;

UPDATE public.products
SET
  preco = 'R$ 2.087,10',
  preco_valor = 2087.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 2.087,10',
    'precoVistaValor', 2087.10,
    'precoParcelado', 'ou 10x de R$ 231,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 2.087,10)', '10x de R$ 231,90 (Total R$ 2.319,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a1-mini';

UPDATE public.products
SET
  preco = 'R$ 3.509,10',
  preco_valor = 3509.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 3.509,10',
    'precoVistaValor', 3509.10,
    'precoParcelado', 'ou 10x de R$ 389,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 3.509,10)', '10x de R$ 389,90 (Total R$ 3.899,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a1-mini-combo';

UPDATE public.products
SET
  preco = 'R$ 2.915,10',
  preco_valor = 2915.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 2.915,10',
    'precoVistaValor', 2915.10,
    'precoParcelado', 'ou 10x de R$ 323,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 2.915,10)', '10x de R$ 323,90 (Total R$ 3.239,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a1-normal';

UPDATE public.products
SET
  preco = 'R$ 4.409,10',
  preco_valor = 4409.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 4.409,10',
    'precoVistaValor', 4409.10,
    'precoParcelado', 'ou 10x de R$ 489,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 4.409,10)', '10x de R$ 489,90 (Total R$ 4.899,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a1-combo';

UPDATE public.products
SET
  preco = 'R$ 4.283,10',
  preco_valor = 4283.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 4.283,10',
    'precoVistaValor', 4283.10,
    'precoParcelado', 'ou 10x de R$ 475,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 4.283,10)', '10x de R$ 475,90 (Total R$ 4.759,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a2l';

UPDATE public.products
SET
  preco = 'R$ 5.759,10',
  preco_valor = 5759.10,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 5.759,10',
    'precoVistaValor', 5759.10,
    'precoParcelado', 'ou 10x de R$ 639,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 5.759,10)', '10x de R$ 639,90 (Total R$ 6.399,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-a2l-combo';

UPDATE public.products
SET
  preco = 'R$ 8.500,00',
  preco_valor = 8500.00,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 8.500,00',
    'precoVistaValor', 8500.00,
    'precoParcelado', 'ou 10x de R$ 949,90',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 8.500,00)', '10x de R$ 949,90 (Total R$ 9.499,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-bambu-p2s';

UPDATE public.products
SET
  preco = 'R$ 10.791,00',
  preco_valor = 10791.00,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'precoVista', 'R$ 10.791,00',
    'precoVistaValor', 10791.00,
    'precoParcelado', 'ou 10x de R$ 1.199,00',
    'select1Opcoes', jsonb_build_array('À Vista no PIX (R$ 10.791,00)', '10x de R$ 1.199,00 (Total R$ 11.990,00)')
  ),
  updated_at = NOW()
WHERE id = 'imp-snapmaker';

COMMIT;
