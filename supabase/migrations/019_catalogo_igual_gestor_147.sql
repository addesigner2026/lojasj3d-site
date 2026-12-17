-- 019 — Deixa as cores de filamento do site iguais ao PDF do gestor (147 códigos).
-- Rodar no Supabase: SQL Editor → colar tudo → Run. Pode rodar mais de uma vez sem duplicar.
--
-- O que faz:
--   1) Remove 3 códigos que não existem no gestor: 37 (Cinza), 79 (Winsome Orchid) e 97 (PETG Verde Oliva).
--   2) Cadastra os 21 códigos do gestor que faltavam no site (preço à vista e estoque do PDF de 16/12/2026).
--      Estoque: 0 ou negativo = esgotado; 1 a 3 = poucas unidades; acima de 3 = disponível.
--      A cor da bolinha é aproximada; Bambu Lab usa o hex oficial (Sunflower Yellow, Desert Tan, Red).
--      Cores sem foto própria usam a foto da linha (dá para trocar depois no painel).

begin;

-- 1) Remover os 3 códigos que não estão no gestor
delete from public.products
where item_type = 'filament_color'
  and id in ('cor-coresMaxPrint-37-23', 'cor-coresMaxPrint-79-34', 'cor-coresPetg-97-10');

-- 2) Cadastrar os 21 códigos que faltavam
insert into public.products
  (id, nome, descricao, preco, preco_valor, imagem, categoria, marca, stock_status,
   item_type, paleta_chave, cod, hex, ordem, metadata)
select v.id, v.nome, v.descricao, v.preco, v.preco_valor, v.imagem, 'filamentos', v.marca, v.stock_status,
       'filament_color', v.paleta, v.cod, v.hex, v.ordem,
       jsonb_build_object(
         'filtro', 'none',
         'imgCatalogo', v.imagem,
         'usaFotoCatalogoDireta', v.imagem <> '',
         'tipo', v.descricao
       )
from (values
  -- PLA Masterprint
  ('cor-coresMaxPrint-71-54',  'coresMaxPrint', '71',  'Rosa',                     'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90::numeric,  '#F472B6', 'assets/produtos/filamentos/cod_71.jpg', 'esgotado',        54),
  ('cor-coresMaxPrint-82-55',  'coresMaxPrint', '82',  'Verde Claro',              'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#86EFAC', 'assets/produtos/filamentos/cod_82.jpg', 'poucas_unidades', 55),
  ('cor-coresMaxPrint-202-56', 'coresMaxPrint', '202', 'Fosforescente Verde',      'Filamento Masterprint', 'Masterprint', 'R$ 104,90', 104.90, '#A3E635', '', 'disponivel',      56),
  ('cor-coresMaxPrint-204-57', 'coresMaxPrint', '204', 'Transparente',             'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#E5E7EB', '', 'disponivel',      57),
  ('cor-coresMaxPrint-205-58', 'coresMaxPrint', '205', 'Amarelo',                  'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#FACC15', '', 'esgotado',        58),
  ('cor-coresMaxPrint-206-59', 'coresMaxPrint', '206', 'Roxo',                     'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#7C3AED', '', 'esgotado',        59),
  ('cor-coresMaxPrint-207-60', 'coresMaxPrint', '207', 'Lilás Pastel',             'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#C4B5FD', '', 'disponivel',      60),
  ('cor-coresMaxPrint-208-61', 'coresMaxPrint', '208', 'Azul Pastel',              'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#93C5FD', '', 'disponivel',      61),
  ('cor-coresMaxPrint-209-62', 'coresMaxPrint', '209', 'Rosa Pastel',              'Filamento Masterprint', 'Masterprint', 'R$ 84,90',  84.90,  '#F9A8D4', '', 'disponivel',      62),
  ('cor-coresMaxPrint-225-63', 'coresMaxPrint', '225', 'Fibra de Vidro 5% Branco', 'Filamento Masterprint', 'Masterprint', 'R$ 94,90',  94.90,  '#F4F4F5', '', 'disponivel',      63),
  ('cor-coresMaxPrint-226-64', 'coresMaxPrint', '226', 'Fibra de Vidro 10% Branco','Filamento Masterprint', 'Masterprint', 'R$ 94,90',  94.90,  '#F4F4F5', '', 'disponivel',      64),
  ('cor-coresMaxPrint-229-65', 'coresMaxPrint', '229', 'Rainbow Fosforescente',    'Filamento Masterprint', 'Masterprint', 'R$ 104,90', 104.90, '#A855F7', '', 'poucas_unidades', 65),
  -- PLA Silk
  ('cor-coresPlaSilk-203-24',  'coresPlaSilk',  '203', 'Verde Neon',               'Filamento Masterprint', 'Masterprint', 'R$ 94,90',  94.90,  '#84CC16', '', 'disponivel',      24),
  ('cor-coresPlaSilk-230-25',  'coresPlaSilk',  '230', 'Rainbow',                  'Filamento Masterprint', 'Masterprint', 'R$ 104,90', 104.90, '#A855F7', '', 'disponivel',      25),
  -- PETG
  ('cor-coresPetg-227-26',     'coresPetg',     '227', 'Translúcido Amarelo',      'Filamento Masterprint', 'Masterprint', 'R$ 74,90',  74.90,  '#FDE68A', '', 'disponivel',      26),
  ('cor-coresPetg-232-27',     'coresPetg',     '232', 'Preto New',                'Filamento Masterprint', 'Masterprint', 'R$ 64,90',  64.90,  '#18181B', '', 'disponivel',      27),
  -- TPU
  ('cor-coresTpu-223-6',       'coresTpu',      '223', 'Vermelho',                 'Filamento Masterprint', 'Masterprint', 'R$ 104,90', 104.90, '#DC2626', '', 'disponivel',      6),
  ('cor-coresTpu-224-7',       'coresTpu',      '224', 'Verde',                    'Filamento Masterprint', 'Masterprint', 'R$ 104,90', 104.90, '#22C55E', '', 'poucas_unidades', 7),
  -- Bambu Lab (refil)
  ('cor-coresBambuLab-117-23', 'coresBambuLab', '117', 'Refil Amarelo Girassol',   '1KG Refil RFID', 'Bambu Lab', 'R$ 84,90',  84.90,  '#FEC600', '', 'disponivel',      23),
  ('cor-coresBambuLab-231-24', 'coresBambuLab', '231', 'Refil Matte Bege',         '1KG Refil RFID', 'Bambu Lab', 'R$ 94,90',  94.90,  '#E8DBB7', '', 'disponivel',      24),
  ('cor-coresBambuLab-234-25', 'coresBambuLab', '234', 'Refil Vermelho',           '1KG Refil RFID', 'Bambu Lab', 'R$ 94,90',  94.90,  '#C12E1F', '', 'esgotado',        25)
) as v(id, paleta, cod, nome, descricao, marca, preco, preco_valor, hex, imagem, stock_status, ordem)
where not exists (
  select 1 from public.products p
  where p.item_type = 'filament_color' and p.paleta_chave = v.paleta and p.cod = v.cod
)
on conflict (id) do nothing;

commit;

-- Conferência: deve mostrar total_cores = 147
select count(*) as total_cores from public.products where item_type = 'filament_color';
