-- ============================================================================
-- Schema Completo do CMS White-Label para Supabase (PostgreSQL + RLS + Storage)
-- Cole este arquivo no SQL Editor do seu projeto Supabase e clique em "Run".
-- Pode ser executado mais de uma vez com segurança (idempotente).
-- ============================================================================

-- 1. Tabelas principais
create table if not exists public.site_settings (
  id text primary key default 'global',
  site_name text not null check (char_length(site_name) between 1 and 80),
  tagline text not null default '' check (char_length(tagline) <= 160),
  subtitle text not null default '' check (char_length(subtitle) <= 160),
  description text not null default '' check (char_length(description) <= 400),
  logo_header_url text not null default '' check (char_length(logo_header_url) <= 500),
  logo_footer_url text not null default '' check (char_length(logo_footer_url) <= 500),
  logo_vertical_url text not null default '' check (char_length(logo_vertical_url) <= 500),
  favicon_url text not null default '' check (char_length(favicon_url) <= 500),
  site_background_url text not null default '' check (char_length(site_background_url) <= 500),
  primary_color text not null default '#4A1D51' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text not null default '#B0366D' check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text not null default '#F28C28' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  teal_color text not null default '#2E8B8E' check (teal_color ~ '^#[0-9A-Fa-f]{6}$'),
  cream_color text not null default '#F5E7D9' check (cream_color ~ '^#[0-9A-Fa-f]{6}$'),
  header_color text not null default '#F5E7D9' check (header_color ~ '^#[0-9A-Fa-f]{6}$'),
  footer_color text not null default '#FFFFFF' check (footer_color ~ '^#[0-9A-Fa-f]{6}$'),
  site_background_transparency integer not null default 16 check (site_background_transparency between 0 and 100),
  contact_email text not null default '' check (char_length(contact_email) <= 120),
  contact_phone text not null default '' check (char_length(contact_phone) <= 40),
  location_text text not null default '' check (char_length(location_text) <= 160),
  footer_text text not null default '' check (char_length(footer_text) <= 240),
  cta_label text not null default 'Participar' check (char_length(cta_label) between 1 and 40),
  cta_target text not null default 'contato' check (char_length(cta_target) between 1 and 120),
  updated_at timestamptz not null default now(),
  updated_by text not null default '' check (char_length(updated_by) <= 128)
);

alter table public.site_settings
  add column if not exists site_background_url text not null default '';
alter table public.site_settings drop constraint if exists site_settings_site_background_url_check;
alter table public.site_settings
  add constraint site_settings_site_background_url_check check (char_length(site_background_url) <= 500);

alter table public.site_settings
  add column if not exists header_color text not null default '#F5E7D9';
alter table public.site_settings drop constraint if exists site_settings_header_color_check;
alter table public.site_settings
  add constraint site_settings_header_color_check check (header_color ~ '^#[0-9A-Fa-f]{6}$');

alter table public.site_settings
  add column if not exists footer_color text not null default '#FFFFFF';
alter table public.site_settings drop constraint if exists site_settings_footer_color_check;
alter table public.site_settings
  add constraint site_settings_footer_color_check check (footer_color ~ '^#[0-9A-Fa-f]{6}$');

alter table public.site_settings
  add column if not exists site_background_transparency integer not null default 16;
alter table public.site_settings drop constraint if exists site_settings_site_background_transparency_check;
alter table public.site_settings
  add constraint site_settings_site_background_transparency_check check (site_background_transparency between 0 and 100);

create table if not exists public.menus (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  label text not null check (char_length(label) between 1 and 50),
  location text not null check (location in ('header', 'footer')),
  link_type text not null check (link_type in ('page', 'external')),
  target text not null check (char_length(target) between 1 and 200),
  sort_order integer not null default 0 check (sort_order between 0 and 999),
  parent_id text not null default '' check (char_length(parent_id) <= 128),
  visible boolean not null default true,
  open_in_new_tab boolean not null default false,
  author_id text not null default '' check (char_length(author_id) <= 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pages (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 120),
  seo_description text not null default '' check (char_length(seo_description) <= 300),
  status text not null default 'published' check (status in ('published', 'draft')),
  show_in_sitemap boolean not null default true,
  blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(blocks) = 'array' and jsonb_array_length(blocks) <= 20),
  author_id text not null default '' check (char_length(author_id) <= 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pages drop constraint if exists pages_slug_check;
alter table public.pages add constraint pages_slug_check check (slug ~ '^[a-z0-9/-]{1,80}$');

create table if not exists public.contact_messages (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 5 and 120),
  subject text not null check (char_length(subject) between 2 and 140),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'read', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.admins (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  email text not null check (char_length(email) between 5 and 120),
  name text not null check (char_length(name) between 1 and 100),
  role text not null default 'editor',
  added_by text not null default '' check (char_length(added_by) <= 128),
  created_at timestamptz not null default now()
);

alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (lower(role) in ('admin', 'editor'));

create or replace function public.normalize_admin_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.email := lower(trim(new.email));
  new.role := lower(trim(new.role));
  return new;
end;
$$;

drop trigger if exists trg_normalize_admin_row on public.admins;
create trigger trg_normalize_admin_row
  before insert or update on public.admins
  for each row execute function public.normalize_admin_row();

create unique index if not exists admins_email_lower_idx on public.admins (lower(email));

-- 2. Função de verificação de administrador 100% controlada pela tabela public.admins
create or replace function public.is_cms_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from auth.users u
    join public.admins a
      on a.id = u.id::text
      or lower(a.email) = lower(coalesce(u.email, ''))
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

grant execute on function public.is_cms_admin() to authenticated;

-- 3. Permissões de acesso às tabelas (a segurança fina é aplicada abaixo via RLS)
grant usage on schema public to anon, authenticated;

grant select on table public.site_settings, public.menus, public.pages to anon;
grant insert on table public.contact_messages to anon;

grant select, insert, update, delete on table
  public.site_settings,
  public.menus,
  public.pages,
  public.contact_messages,
  public.admins
to authenticated;

-- 4. Ativar Row Level Security (RLS) em todas as tabelas
alter table public.site_settings enable row level security;
alter table public.menus enable row level security;
alter table public.pages enable row level security;
alter table public.contact_messages enable row level security;
alter table public.admins enable row level security;

-- Políticas: site_settings
drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read"
  on public.site_settings for select
  using (true);

drop policy if exists "site_settings_admin_write" on public.site_settings;
create policy "site_settings_admin_write"
  on public.site_settings for all
  using (public.is_cms_admin())
  with check (public.is_cms_admin());

-- Políticas: menus
drop policy if exists "menus_public_read" on public.menus;
create policy "menus_public_read"
  on public.menus for select
  using (visible = true or public.is_cms_admin());

drop policy if exists "menus_admin_write" on public.menus;
create policy "menus_admin_write"
  on public.menus for all
  using (public.is_cms_admin())
  with check (public.is_cms_admin());

-- Políticas: pages
drop policy if exists "pages_public_read" on public.pages;
create policy "pages_public_read"
  on public.pages for select
  using (status = 'published' or public.is_cms_admin());

drop policy if exists "pages_admin_write" on public.pages;
create policy "pages_admin_write"
  on public.pages for all
  using (public.is_cms_admin())
  with check (public.is_cms_admin());

-- Políticas: contact_messages (visitantes apenas enviam; apenas admins leem/gerenciam)
drop policy if exists "contact_messages_public_insert" on public.contact_messages;
create policy "contact_messages_public_insert"
  on public.contact_messages for insert
  with check (status = 'new');

drop policy if exists "contact_messages_admin_select" on public.contact_messages;
create policy "contact_messages_admin_select"
  on public.contact_messages for select
  using (public.is_cms_admin());

drop policy if exists "contact_messages_admin_update" on public.contact_messages;
create policy "contact_messages_admin_update"
  on public.contact_messages for update
  using (public.is_cms_admin())
  with check (public.is_cms_admin());

drop policy if exists "contact_messages_admin_delete" on public.contact_messages;
create policy "contact_messages_admin_delete"
  on public.contact_messages for delete
  using (public.is_cms_admin());

-- Políticas: admins
drop policy if exists "admins_self_or_admin_read" on public.admins;
create policy "admins_self_or_admin_read"
  on public.admins for select
  using (
    id = auth.uid()::text
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.is_cms_admin()
  );

drop policy if exists "admins_admin_write" on public.admins;
create policy "admins_admin_write"
  on public.admins for all
  using (public.is_cms_admin())
  with check (public.is_cms_admin());

-- 4. Bucket de Storage público para imagens do CMS (upload restrito a admins)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cms-images',
  'cms-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "cms_images_public_read" on storage.objects;
create policy "cms_images_public_read"
  on storage.objects for select
  using (bucket_id = 'cms-images');

drop policy if exists "cms_images_admin_insert" on storage.objects;
create policy "cms_images_admin_insert"
  on storage.objects for insert
  with check (bucket_id = 'cms-images' and public.is_cms_admin());

drop policy if exists "cms_images_admin_update" on storage.objects;
create policy "cms_images_admin_update"
  on storage.objects for update
  using (bucket_id = 'cms-images' and public.is_cms_admin())
  with check (bucket_id = 'cms-images' and public.is_cms_admin());

drop policy if exists "cms_images_admin_delete" on storage.objects;
create policy "cms_images_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'cms-images' and public.is_cms_admin());

-- 5. Administrador inicial cadastrado no banco (edite o e-mail abaixo ou adicione outros na tabela public.admins)
insert into public.admins (id, email, name, role, added_by)
values ('admin-principal', 'hugoderllyarly@gmail.com', 'Administrador Principal', 'admin', 'sql-setup')
on conflict do nothing;
