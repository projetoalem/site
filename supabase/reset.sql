-- ============================================================================
-- Script de Reset do Banco (Começar do Zero para um Novo Deploy)
-- Cole este arquivo no SQL Editor do Supabase e clique em "Run".
--
-- O que ele faz:
--   1) Limpa todo o conteúdo do site (configurações, menus, páginas e mensagens).
--   2) Mantém a tabela public.admins para você NÃO perder acesso ao /admin.
-- ============================================================================

truncate table
  public.site_settings,
  public.menus,
  public.pages,
  public.contact_messages;

-- ----------------------------------------------------------------------------
-- OPCIONAL: Se quiser também zerar os administradores (ex.: trocar de cliente)
-- descomente as linhas abaixo, ajuste o e-mail do novo dono e rode junto:
-- ----------------------------------------------------------------------------
-- truncate table public.admins;
-- insert into public.admins (id, email, name, role, added_by)
-- values ('admin-principal', 'novo-admin@seusite.com', 'Administrador Principal', 'admin', 'reset')
-- on conflict (id) do nothing;

-- Observação sobre imagens enviadas:
-- Para apagar imagens antigas enviadas ao Storage, abra no painel do Supabase:
-- Storage -> cms-images -> Empty bucket.
