-- ============================================================================
-- MIGRATION 016: CORREÇÕES DA AUDITORIA DE SEGURANÇA (CLOUDFLARE SECURITY-AUDIT)
-- ============================================================================
-- 100% idempotente e segura. NÃO apaga dados e NÃO quebra fluxos existentes.
-- Corrige todos os achados de banco de dados (CRÍTICO, ALTO, MÉDIO e BAIXO):
--   1. [ALTO] Remove a política antiga "configuracoes_site_select_policy"
--      (USING true) que permanecia ativa após a migration 014.
--   2. [CRÍTICO] Trava public.processar_eliminacao_titular() exigindo
--      auth.uid() IS NOT NULL AND public.is_admin() e derivando o e-mail
--      do responsável diretamente de public.profiles.
--   3. [MÉDIO] Trava public.executar_rotina_retencao_lgpd() exigindo
--      public.is_admin() quando chamado por usuário autenticado (mantendo
--      compatibilidade com pg_cron / service_role quando auth.uid() IS NULL).
--   4. [MÉDIO] Revoga EXECUTE de public, anon e authenticated nas funções
--      auxiliares internas allocate_issued_quote_number e
--      recalculate_issued_quote_totals.
--   5. [MÉDIO] Restringe INSERT direto em public.quotes a public.is_staff()
--      (clientes continuam usando public.create_quote_from_cart).
--   6. [MÉDIO] Endurece public.termos_consentimento (remove WITH CHECK true
--      de anon e substitui subquery em auth.users por auth.jwt()->>'email').
--   7. [MÉDIO] Restringe UPDATE em public.orcamentos legado a is_equipe_interna().
--   8. [BAIXO] Exige actor_id = auth.uid() em issued_quote_audit_staff_insert
--      e limita MIME/tamanho do bucket público produtos-midia (8 MB, imagens).
-- ============================================================================

begin;

-- 1. [ALTO] Remover política permissiva antiga em public.configuracoes_site
drop policy if exists "configuracoes_site_select_policy" on public.configuracoes_site;

-- 2. [CRÍTICO] Trava estrita de administrador em public.processar_eliminacao_titular()
create or replace function public.processar_eliminacao_titular(
  p_solicitacao_id uuid,
  p_email_ou_id text,
  p_responsavel_email text default 'admin@lojasj.com'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_responsavel text;
  v_cliente record;
  v_possui_fiscal boolean := false;
  v_resposta text;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Acesso negado: apenas administradores aprovados podem processar eliminação de titulares.';
  end if;

  select coalesce(nullif(trim(email), ''), 'admin@lojasj.com')
  into v_responsavel
  from public.profiles
  where id = v_uid;

  select * into v_cliente
  from public.clientes
  where email = lower(trim(p_email_ou_id)) or id = trim(p_email_ou_id)
  limit 1;

  if v_cliente.id is null then
    return jsonb_build_object('sucesso', false, 'mensagem', 'Cliente não localizado na base.');
  end if;

  select exists (
    select 1 from public.orcamentos
    where (cliente_id = v_cliente.id or lower(trim(cliente_nome)) = lower(trim(v_cliente.nome)))
      and reter_ate > now()
  ) into v_possui_fiscal;

  if v_possui_fiscal then
    update public.clientes
    set bloqueado_para_uso = true,
        atualizado_em = now()
    where id = v_cliente.id;

    update public.termos_consentimento
    set consentimento_concedido = false,
        revogado_em = now(),
        motivo_revogacao = 'Eliminação solicitada pelo titular - bloqueio fiscal aplicado'
    where titular_identificador = v_cliente.email;

    v_resposta := 'Seus dados de cadastro foram bloqueados e o consentimento de marketing revogado. No entanto, os registros de pedidos e notas fiscais emitidas nos últimos 5 anos foram mantidos em cumprimento à obrigação legal tributária (Art. 16, I da LGPD c/c Art. 173 do Código Tributário Nacional).';
  else
    update public.clientes
    set nome = 'Titular Excluído #' || substr(md5(id), 1, 8),
        cnpj_cpf = '000.***.***-00',
        endereco = 'Excluído a pedido do titular (Art. 18 LGPD)',
        bairro_cidade_uf = 'Retido / PR',
        cep_telefone = null,
        email = 'excluido_' || substr(md5(id), 1, 8) || '@lgpd.solicitado',
        anonimizado = true,
        bloqueado_para_uso = true,
        atualizado_em = now()
    where id = v_cliente.id;

    update public.termos_consentimento
    set consentimento_concedido = false,
        revogado_em = now(),
        motivo_revogacao = 'Exclusão total a pedido do titular'
    where titular_identificador = v_cliente.email;

    v_resposta := 'Seus dados pessoais foram integralmente eliminados e anonimizados do sistema com sucesso, em atendimento ao Art. 18 da LGPD.';
  end if;

  if p_solicitacao_id is not null then
    update public.solicitacoes_titular
    set status = 'concluida',
        responsavel_email = v_responsavel,
        resposta_texto = v_resposta,
        concluida_em = now(),
        atualizado_em = now()
    where id = p_solicitacao_id;
  end if;

  insert into public.auditoria_logs (
    tabela, operacao, registro_id, usuario_id, usuario_email, dados_novos
  ) values (
    'clientes',
    'EXCLUSAO_TITULAR_ATENDIDA',
    v_cliente.id,
    v_uid,
    v_responsavel,
    jsonb_build_object(
      'bloqueio_fiscal', v_possui_fiscal,
      'cliente_id', v_cliente.id,
      'solicitacao_id', p_solicitacao_id
    )
  );

  return jsonb_build_object(
    'sucesso', true,
    'bloqueio_fiscal', v_possui_fiscal,
    'resposta', v_resposta
  );
end;
$$;

revoke all on function public.processar_eliminacao_titular(uuid, text, text) from public, anon;
grant execute on function public.processar_eliminacao_titular(uuid, text, text) to authenticated;

-- 3. [MÉDIO] Trava de administrador em public.executar_rotina_retencao_lgpd()
create or replace function public.executar_rotina_retencao_lgpd()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clientes_anonimizados integer := 0;
  v_clientes_bloqueados integer := 0;
  v_orcamentos_anonimizados integer := 0;
  r_cli record;
  r_orc record;
  v_possui_obrigacao_fiscal boolean;
begin
  -- Permite execução interna via pg_cron/service_role (auth.uid() IS NULL) ou admin autenticado
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Acesso negado: apenas administradores aprovados podem executar a rotina de retenção LGPD.';
  end if;

  for r_cli in
    select id, nome, email, cnpj_cpf
    from public.clientes
    where reter_ate <= now() and anonimizado = false
  loop
    select exists (
      select 1 from public.orcamentos
      where cliente_id = r_cli.id
        and reter_ate > now()
    ) into v_possui_obrigacao_fiscal;

    if v_possui_obrigacao_fiscal then
      update public.clientes
      set bloqueado_para_uso = true,
          atualizado_em = now()
      where id = r_cli.id;

      update public.termos_consentimento
      set consentimento_concedido = false,
          revogado_em = now(),
          motivo_revogacao = 'Bloqueio automático por expiração de retenção LGPD'
      where titular_identificador = r_cli.email
        and finalidade = 'comunicacoes_marketing'
        and revogado_em is null;

      insert into public.auditoria_logs (
        tabela, operacao, registro_id, usuario_email, dados_novos
      ) values (
        'clientes',
        'BLOQUEIO_LEGAL_FISCAL',
        r_cli.id,
        'sistema@lgpd.interno',
        jsonb_build_object(
          'motivo', 'Guarda obrigatória tributária de 5 anos (Art. 16, I LGPD c/c Art. 173 CTN)',
          'cliente_id', r_cli.id
        )
      );

      v_clientes_bloqueados := v_clientes_bloqueados + 1;
    else
      update public.clientes
      set nome = 'Titular Anonimizado #' || substr(md5(id), 1, 8),
          cnpj_cpf = '000.***.***-00',
          endereco = 'Expurgado por Prazo de Retenção LGPD',
          bairro_cidade_uf = 'Retido / PR',
          cep_telefone = null,
          email = 'anonimizado_' || substr(md5(id), 1, 8) || '@lgpd.expirado',
          anonimizado = true,
          bloqueado_para_uso = true,
          atualizado_em = now()
      where id = r_cli.id;

      insert into public.auditoria_logs (
        tabela, operacao, registro_id, usuario_email, dados_novos
      ) values (
        'clientes',
        'ANONIMIZACAO_RETENCAO',
        r_cli.id,
        'sistema@lgpd.interno',
        jsonb_build_object(
          'motivo', 'Decurso do prazo de retenção e ausência de obrigações fiscais pendentes (Art. 16 LGPD)',
          'cliente_id', r_cli.id
        )
      );

      v_clientes_anonimizados := v_clientes_anonimizados + 1;
    end if;
  end loop;

  for r_orc in
    select id, metadados
    from public.orcamentos
    where reter_ate <= now() and anonimizado = false
  loop
    update public.orcamentos
    set cliente_nome = 'Cliente Histórico Anonimizado',
        metadados = jsonb_build_object(
          'anonimizado', true,
          'expurgado_em', now(),
          'itens_resumo', coalesce(metadados->'itens_resumo', '[]'::jsonb)
        ),
        anonimizado = true,
        bloqueado_para_uso = true,
        motivo_bloqueio_legal = 'Expirado após 5 anos fiscais (Art. 173 CTN e Art. 16 LGPD)',
        atualizado_em = now()
    where id = r_orc.id;

    insert into public.auditoria_logs (
      tabela, operacao, registro_id, usuario_email, dados_novos
    ) values (
      'orcamentos',
      'ANONIMIZACAO_FISCAL_5_ANOS',
      r_orc.id,
      'sistema@lgpd.interno',
      jsonb_build_object(
        'motivo', 'Prescrição do prazo fiscal de 5 anos (Art. 173/174 CTN)',
        'orcamento_id', r_orc.id
      )
    );

    v_orcamentos_anonimizados := v_orcamentos_anonimizados + 1;
  end loop;

  return jsonb_build_object(
    'executado_em', now(),
    'clientes_bloqueados', v_clientes_bloqueados,
    'clientes_anonimizados', v_clientes_anonimizados,
    'orcamentos_anonimizados', v_orcamentos_anonimizados
  );
end;
$$;

revoke all on function public.executar_rotina_retencao_lgpd() from public, anon;
grant execute on function public.executar_rotina_retencao_lgpd() to authenticated;

-- 4. [MÉDIO] Revogar acesso direto de anon/authenticated às funções internas de orçamentos timbrados
do $$
begin
  if to_regprocedure('public.allocate_issued_quote_number(integer)') is not null then
    revoke all on function public.allocate_issued_quote_number(integer) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.recalculate_issued_quote_totals(uuid)') is not null then
    revoke all on function public.recalculate_issued_quote_totals(uuid) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.gerar_protocolo_lgpd()') is not null then
    revoke all on function public.gerar_protocolo_lgpd() from public, anon, authenticated;
  end if;
end $$;

-- 5. [MÉDIO] Impedir INSERT direto de cliente em public.quotes (força uso da RPC create_quote_from_cart)
do $$
begin
  if to_regclass('public.quotes') is not null then
    drop policy if exists "quotes_insert_own_or_staff" on public.quotes;
    create policy "quotes_insert_own_or_staff"
      on public.quotes for insert
      to authenticated
      with check (public.is_staff());
  end if;
end $$;

-- 6. [MÉDIO] Endurecer public.termos_consentimento (remover WITH CHECK true de anon e subquery auth.users)
do $$
begin
  if to_regclass('public.termos_consentimento') is not null then
    revoke insert, update, delete on public.termos_consentimento from anon;

    drop policy if exists "termos_consentimento_insert" on public.termos_consentimento;
    create policy "termos_consentimento_insert"
      on public.termos_consentimento for insert
      to authenticated
      with check (
        public.is_equipe_interna()
        or lower(titular_identificador) = lower(coalesce(auth.jwt()->>'email', ''))
      );

    drop policy if exists "termos_consentimento_select" on public.termos_consentimento;
    create policy "termos_consentimento_select"
      on public.termos_consentimento for select
      to authenticated
      using (
        public.is_equipe_interna()
        or lower(titular_identificador) = lower(coalesce(auth.jwt()->>'email', ''))
      );

    drop policy if exists "termos_consentimento_update" on public.termos_consentimento;
    create policy "termos_consentimento_update"
      on public.termos_consentimento for update
      to authenticated
      using (
        public.is_admin()
        or lower(titular_identificador) = lower(coalesce(auth.jwt()->>'email', ''))
      )
      with check (
        public.is_admin()
        or lower(titular_identificador) = lower(coalesce(auth.jwt()->>'email', ''))
      );
  end if;
end $$;

-- 7. [MÉDIO] Impedir cliente de alterar status/total na tabela legada public.orcamentos
do $$
begin
  if to_regclass('public.orcamentos') is not null then
    drop policy if exists "orcamentos_update_policy" on public.orcamentos;
    create policy "orcamentos_update_policy"
      on public.orcamentos for update
      to authenticated
      using (public.is_equipe_interna())
      with check (public.is_equipe_interna());
  end if;
end $$;

-- 8. [BAIXO] Impedir spoofing de actor_id em issued_quote_audit_logs e restringir MIME/tamanho do bucket público
do $$
begin
  if to_regclass('public.issued_quote_audit_logs') is not null then
    drop policy if exists "issued_quote_audit_staff_insert" on public.issued_quote_audit_logs;
    create policy "issued_quote_audit_staff_insert"
      on public.issued_quote_audit_logs for insert
      to authenticated
      with check (public.is_staff() and actor_id = (select auth.uid()));
  end if;
end $$;

update storage.buckets
set
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'produtos-midia';

commit;
