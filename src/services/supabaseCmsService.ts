import {
  DEFAULT_MENUS,
  DEFAULT_PAGES,
  DEFAULT_SITE_SETTINGS,
} from '../data/defaultAlemDoRecreio';
import { supabase } from '../supabase';
import {
  AdminUser,
  BlockBackgroundKey,
  BLUEPRINT_LIMITS,
  CardBackgroundKey,
  CmsPage,
  ColorOverrideKey,
  ContactMessage,
  ContactMessageStatus,
  MenuItem,
  PageBlock,
  RichTextImagePosition,
  RichTextImageSize,
  sanitizeId,
  sanitizeSlug,
  SiteSettings,
  TextAlignKey,
} from '../types/cms';

type TableName = 'site_settings' | 'menus' | 'pages' | 'contact_messages' | 'admins';

const VALID_BACKGROUNDS: ReadonlySet<BlockBackgroundKey> = new Set([
  'site_bg',
  'white',
  'neutral',
  'cream',
  'purple',
  'magenta',
  'orange',
  'teal',
]);

const VALID_CARD_BACKGROUNDS: ReadonlySet<CardBackgroundKey> = new Set([
  'white',
  'neutral',
  'cream',
  'purple',
  'magenta',
  'orange',
  'teal',
]);

const VALID_TEXT_ALIGNS: ReadonlySet<TextAlignKey> = new Set([
  'left',
  'center',
  'right',
  'justify',
]);

const VALID_IMAGE_POSITIONS: ReadonlySet<RichTextImagePosition> = new Set([
  'right',
  'left',
  'above',
  'middle',
  'below',
]);

const VALID_IMAGE_SIZES: ReadonlySet<RichTextImageSize> = new Set([
  'auto',
  'sm',
  'md',
  'original',
]);

const VALID_COLOR_OVERRIDES: ReadonlySet<ColorOverrideKey> = new Set([
  'auto',
  'purple',
  'magenta',
  'orange',
  'teal',
  'cream',
  'white',
  'dark',
]);

function clampString(val: string | undefined | null, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, max);
}

function normalizeColor(val: string | undefined, fallback: string): string {
  const s = (val || '').trim();
  return BLUEPRINT_LIMITS.hexColorPattern.test(s) ? s : fallback;
}

function sanitizeBlocks(blocks: PageBlock[]): PageBlock[] {
  return (blocks || []).slice(0, BLUEPRINT_LIMITS.blocksMax).map((block, index) => ({
    id: clampString(block.id || `block-${index + 1}`, 64, `block-${index + 1}`),
    type: block.type,
    ...(block.hidden ? { hidden: true } : {}),
    heading: clampString(block.heading, 160),
    subheading: clampString(block.subheading, 160),
    body: clampString(block.body, 12000),
    ...(block.bodyAlign && VALID_TEXT_ALIGNS.has(block.bodyAlign)
      ? { bodyAlign: block.bodyAlign }
      : {}),
    ...(block.background && VALID_BACKGROUNDS.has(block.background)
      ? { background: block.background }
      : {}),
    ...(block.cardBackground && VALID_CARD_BACKGROUNDS.has(block.cardBackground)
      ? { cardBackground: block.cardBackground }
      : {}),
    ...(typeof block.cardTransparency === 'number' && !Number.isNaN(block.cardTransparency)
      ? {
          cardTransparency: Math.max(0, Math.min(100, Math.round(block.cardTransparency))),
        }
      : {}),
    accent: block.accent || 'purple',
    ...(block.textColorKey &&
    block.textColorKey !== 'auto' &&
    VALID_COLOR_OVERRIDES.has(block.textColorKey)
      ? { textColorKey: block.textColorKey }
      : {}),
    ...(block.kickerColorKey &&
    block.kickerColorKey !== 'auto' &&
    VALID_COLOR_OVERRIDES.has(block.kickerColorKey)
      ? { kickerColorKey: block.kickerColorKey }
      : {}),
    ...(block.barColorKey &&
    block.barColorKey !== 'auto' &&
    VALID_COLOR_OVERRIDES.has(block.barColorKey)
      ? { barColorKey: block.barColorKey }
      : {}),
    ...(block.buttonColorKey &&
    block.buttonColorKey !== 'auto' &&
    VALID_COLOR_OVERRIDES.has(block.buttonColorKey)
      ? { buttonColorKey: block.buttonColorKey }
      : {}),
    ctaLabel: clampString(block.ctaLabel, 60),
    ctaUrl: clampString(block.ctaUrl, 200),
    imageUrl: clampString(block.imageUrl, BLUEPRINT_LIMITS.urlMax),
    ...(block.imagePosition && VALID_IMAGE_POSITIONS.has(block.imagePosition)
      ? { imagePosition: block.imagePosition }
      : {}),
    ...(block.imageSize && VALID_IMAGE_SIZES.has(block.imageSize)
      ? { imageSize: block.imageSize }
      : {}),
    ...(block.imageCaption ? { imageCaption: clampString(block.imageCaption, 240) } : {}),
    videoUrl: clampString(block.videoUrl, 300),
    columns:
      block.columns === 2 ||
      block.columns === 3 ||
      block.columns === 4 ||
      block.columns === 5 ||
      block.columns === 6
        ? block.columns
        : block.type === 'pillars' || block.type === 'logo_strip'
          ? 4
          : 3,
    imageFit: block.imageFit === 'contain' ? 'contain' : 'cover',
    ...(block.logoSize === 'sm' ||
    block.logoSize === 'md' ||
    block.logoSize === 'lg' ||
    block.logoSize === 'xl'
      ? { logoSize: block.logoSize }
      : {}),
    items: (block.items || [])
      .slice(0, block.type === 'logo_strip' ? 24 : 18)
      .map((item) => ({
        title: clampString(item.title, 120),
        description: clampString(item.description, 400),
        ...(item.descriptionAlign && VALID_TEXT_ALIGNS.has(item.descriptionAlign)
          ? { descriptionAlign: item.descriptionAlign }
          : {}),
        meta: clampString(item.meta, 80),
        imageUrl: clampString(item.imageUrl, 500),
        fullText: clampString(item.fullText, 4000),
        ...(item.fullTextAlign && VALID_TEXT_ALIGNS.has(item.fullTextAlign)
          ? { fullTextAlign: item.fullTextAlign }
          : {}),
        linkUrl: clampString(item.linkUrl, 300),
        linkLabel: clampString(item.linkLabel, 60),
      })),
  }));
}

function notifyTableChanged(table: TableName) {
  window.dispatchEvent(new CustomEvent(`cms:supabase:${table}`));
}

function getClient() {
  if (!supabase) {
    throw new Error('Cliente Supabase não inicializado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

function subscribeTable(
  table: TableName,
  refresh: () => Promise<void>,
  onError?: (message: string) => void
): () => void {
  const client = getClient();
  let active = true;

  const safeRefresh = () => {
    if (!active) return;
    void refresh().catch((err) => {
      console.error(`Supabase refresh error (${table}):`, err);
      if (onError) {
        onError(err instanceof Error ? err.message : `Erro ao ler a tabela ${table}.`);
      }
    });
  };

  safeRefresh();

  const onLocalEvent = () => safeRefresh();
  window.addEventListener(`cms:supabase:${table}`, onLocalEvent);

  const channel = client
    .channel(`cms-realtime-${table}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
      safeRefresh();
    })
    .subscribe();

  return () => {
    active = false;
    window.removeEventListener(`cms:supabase:${table}`, onLocalEvent);
    void client.removeChannel(channel);
  };
}

// --- Row Mappers ---

interface SiteSettingsRow {
  id: string;
  site_name: string;
  tagline: string;
  subtitle: string;
  description: string;
  logo_header_url: string;
  logo_footer_url: string;
  logo_vertical_url: string;
  favicon_url: string;
  site_background_url?: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  teal_color: string;
  cream_color: string;
  header_color?: string;
  footer_color?: string;
  site_background_transparency?: number;
  contact_email: string;
  contact_phone: string;
  location_text: string;
  footer_text: string;
  cta_label: string;
  cta_target: string;
  updated_at?: string;
  updated_by?: string;
}

function mapSettingsRow(row: SiteSettingsRow): SiteSettings {
  return {
    ...DEFAULT_SITE_SETTINGS,
    id: row.id,
    siteName: row.site_name,
    tagline: row.tagline ?? '',
    subtitle: row.subtitle ?? '',
    description: row.description ?? '',
    logoHeaderUrl: row.logo_header_url ?? '',
    logoFooterUrl: row.logo_footer_url ?? '',
    logoVerticalUrl: row.logo_vertical_url ?? '',
    faviconUrl: row.favicon_url || DEFAULT_SITE_SETTINGS.faviconUrl,
    siteBackgroundUrl: row.site_background_url ?? '',
    primaryColor: row.primary_color || DEFAULT_SITE_SETTINGS.primaryColor,
    secondaryColor: row.secondary_color || DEFAULT_SITE_SETTINGS.secondaryColor,
    accentColor: row.accent_color || DEFAULT_SITE_SETTINGS.accentColor,
    tealColor: row.teal_color || DEFAULT_SITE_SETTINGS.tealColor,
    creamColor: row.cream_color || DEFAULT_SITE_SETTINGS.creamColor,
    headerColor: row.header_color || row.cream_color || DEFAULT_SITE_SETTINGS.headerColor,
    footerColor: row.footer_color || DEFAULT_SITE_SETTINGS.footerColor,
    siteBackgroundTransparency:
      typeof row.site_background_transparency === 'number'
        ? Math.max(0, Math.min(100, Math.round(row.site_background_transparency)))
        : DEFAULT_SITE_SETTINGS.siteBackgroundTransparency,
    contactEmail: row.contact_email ?? '',
    contactPhone: row.contact_phone ?? '',
    locationText: row.location_text ?? '',
    footerText: row.footer_text ?? '',
    ctaLabel: row.cta_label || DEFAULT_SITE_SETTINGS.ctaLabel,
    ctaTarget: row.cta_target || DEFAULT_SITE_SETTINGS.ctaTarget,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

interface MenuRow {
  id: string;
  label: string;
  location: 'header' | 'footer';
  link_type: 'page' | 'external';
  target: string;
  sort_order: number;
  parent_id: string;
  visible: boolean;
  open_in_new_tab: boolean;
  author_id?: string;
  created_at?: string;
  updated_at?: string;
}

function mapMenuRow(row: MenuRow): MenuItem {
  return {
    id: row.id,
    label: row.label,
    location: row.location,
    linkType: row.link_type,
    target: row.target,
    order: row.sort_order ?? 0,
    parentId: row.parent_id ?? '',
    visible: Boolean(row.visible),
    openInNewTab: Boolean(row.open_in_new_tab),
    authorId: row.author_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface PageRow {
  id: string;
  slug: string;
  title: string;
  seo_description: string;
  status: 'published' | 'draft';
  show_in_sitemap: boolean;
  blocks: PageBlock[];
  author_id?: string;
  created_at?: string;
  updated_at?: string;
}

function mapPageRow(row: PageRow): CmsPage {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    seoDescription: row.seo_description ?? '',
    status: row.status === 'draft' ? 'draft' : 'published',
    showInSitemap: Boolean(row.show_in_sitemap),
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
    authorId: row.author_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  created_at?: string;
}

function mapContactRow(row: ContactMessageRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

interface AdminRow {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'editor';
  added_by: string;
  created_at?: string;
}

function mapAdminRow(row: AdminRow): AdminUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role === 'admin' ? 'admin' : 'editor',
    addedBy: row.added_by ?? '',
    createdAt: row.created_at,
  };
}

// --- Public Listeners ---

export function subscribePublicSettingsSupabase(
  onData: (settings: SiteSettings, existsInDb: boolean) => void,
  onError?: (message: string) => void
): () => void {
  const client = getClient();
  return subscribeTable(
    'site_settings',
    async () => {
      const { data, error } = await client
        .from('site_settings')
        .select('*')
        .eq('id', 'global')
        .maybeSingle();

      if (error) throw error;
      if (data) {
        onData(mapSettingsRow(data as SiteSettingsRow), true);
      } else {
        onData(DEFAULT_SITE_SETTINGS, false);
      }
    },
    onError
  );
}

export function subscribePublicMenusSupabase(
  onData: (menus: MenuItem[], hasDbRecords: boolean) => void,
  onError?: (message: string) => void
): () => void {
  const client = getClient();
  return subscribeTable(
    'menus',
    async () => {
      const { data, error } = await client
        .from('menus')
        .select('*')
        .eq('visible', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      const rows = (data || []) as MenuRow[];
      if (rows.length === 0) {
        onData([], false);
      } else {
        onData(rows.map(mapMenuRow), true);
      }
    },
    onError
  );
}

export function subscribePublicPagesSupabase(
  onData: (pages: CmsPage[], hasDbRecords: boolean) => void,
  onError?: (message: string) => void
): () => void {
  const client = getClient();
  return subscribeTable(
    'pages',
    async () => {
      const { data, error } = await client
        .from('pages')
        .select('*')
        .eq('status', 'published');

      if (error) throw error;
      const rows = (data || []) as PageRow[];
      if (rows.length === 0) {
        onData([], false);
      } else {
        onData(rows.map(mapPageRow), true);
      }
    },
    onError
  );
}

// --- Admin Listeners ---

export function subscribeAdminMenusSupabase(onData: (menus: MenuItem[]) => void): () => void {
  const client = getClient();
  return subscribeTable('menus', async () => {
    const { data, error } = await client
      .from('menus')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) throw error;
    onData(((data || []) as MenuRow[]).map(mapMenuRow));
  });
}

export function subscribeAdminPagesSupabase(onData: (pages: CmsPage[]) => void): () => void {
  const client = getClient();
  return subscribeTable('pages', async () => {
    const { data, error } = await client.from('pages').select('*');
    if (error) throw error;
    onData(((data || []) as PageRow[]).map(mapPageRow));
  });
}

export function subscribeContactMessagesSupabase(
  onData: (items: ContactMessage[]) => void
): () => void {
  const client = getClient();
  return subscribeTable('contact_messages', async () => {
    const { data, error } = await client
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    onData(((data || []) as ContactMessageRow[]).map(mapContactRow));
  });
}

export function subscribeAdminsSupabase(
  onData: (items: AdminUser[]) => void,
  onError?: (message: string) => void
): () => void {
  const client = getClient();
  return subscribeTable(
    'admins',
    async () => {
      const { data, error } = await client.from('admins').select('*');
      if (error) throw new Error(error.message);
      onData(((data || []) as AdminRow[]).map(mapAdminRow));
    },
    onError
  );
}

export async function checkIsRegisteredAdminSupabase(
  uid: string,
  email?: string | null
): Promise<boolean> {
  const client = getClient();

  const { data: rpcAllowed, error: rpcError } = await client.rpc('is_cms_admin');
  if (!rpcError && typeof rpcAllowed === 'boolean') {
    return rpcAllowed;
  }

  const { data: byId, error: idError } = await client
    .from('admins')
    .select('id')
    .eq('id', uid)
    .maybeSingle();

  if (idError) throw idError;
  if (byId) return true;

  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return false;

  const { data: byEmail, error: emailError } = await client
    .from('admins')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();

  if (emailError) throw emailError;
  return Boolean(byEmail);
}

// --- Write Operations ---

export async function saveSiteSettingsSupabase(
  settings: Omit<SiteSettings, 'id' | 'updatedAt' | 'updatedBy'>,
  uid: string
): Promise<void> {
  const client = getClient();
  const payload = {
    id: 'global',
    site_name: clampString(settings.siteName, BLUEPRINT_LIMITS.siteNameMax, 'Meu Projeto'),
    tagline: clampString(settings.tagline, BLUEPRINT_LIMITS.taglineMax),
    subtitle: clampString(settings.subtitle, BLUEPRINT_LIMITS.subtitleMax),
    description: clampString(settings.description, BLUEPRINT_LIMITS.descriptionMax),
    logo_header_url: clampString(settings.logoHeaderUrl, BLUEPRINT_LIMITS.urlMax),
    logo_footer_url: clampString(settings.logoFooterUrl, BLUEPRINT_LIMITS.urlMax),
    logo_vertical_url: clampString(settings.logoVerticalUrl, BLUEPRINT_LIMITS.urlMax),
    favicon_url: clampString(settings.faviconUrl, BLUEPRINT_LIMITS.urlMax),
    site_background_url: clampString(settings.siteBackgroundUrl, BLUEPRINT_LIMITS.urlMax),
    primary_color: normalizeColor(settings.primaryColor, '#4A1D51'),
    secondary_color: normalizeColor(settings.secondaryColor, '#B0366D'),
    accent_color: normalizeColor(settings.accentColor, '#F28C28'),
    teal_color: normalizeColor(settings.tealColor, '#2E8B8E'),
    cream_color: normalizeColor(settings.creamColor, '#F5E7D9'),
    header_color: normalizeColor(settings.headerColor, '#F5E7D9'),
    footer_color: normalizeColor(settings.footerColor, '#FFFFFF'),
    site_background_transparency: Math.max(
      0,
      Math.min(100, Math.round(Number(settings.siteBackgroundTransparency ?? 16) || 0))
    ),
    contact_email: clampString(settings.contactEmail, BLUEPRINT_LIMITS.contactEmailMax),
    contact_phone: clampString(settings.contactPhone, 40),
    location_text: clampString(settings.locationText, 160),
    footer_text: clampString(settings.footerText, 240),
    cta_label: clampString(settings.ctaLabel, 40, 'Participar'),
    cta_target: clampString(settings.ctaTarget, 120, 'contato'),
    updated_at: new Date().toISOString(),
    updated_by: clampString(uid, BLUEPRINT_LIMITS.idMax),
  };

  const { error } = await client.from('site_settings').upsert(payload, { onConflict: 'id' });
  if (error) throw new Error(error.message);
  notifyTableChanged('site_settings');
}

export async function saveMenuItemSupabase(
  item: Omit<MenuItem, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  const client = getClient();
  const docId = sanitizeId(item.id || `menu-${item.location}-${item.label}`);
  const orderNum = Math.max(0, Math.min(999, Math.round(Number(item.order) || 0)));

  const commonFields = {
    label: clampString(item.label, BLUEPRINT_LIMITS.menuLabelMax, 'Link'),
    location: item.location === 'footer' ? 'footer' : 'header',
    link_type: item.linkType === 'external' ? 'external' : 'page',
    target: clampString(item.target, BLUEPRINT_LIMITS.menuTargetMax, 'home'),
    sort_order: orderNum,
    parent_id: clampString(item.parentId, BLUEPRINT_LIMITS.idMax),
    visible: Boolean(item.visible),
    open_in_new_tab: Boolean(item.openInNewTab),
    updated_at: new Date().toISOString(),
  };

  if (isNew) {
    const { error } = await client.from('menus').upsert(
      {
        id: docId,
        ...commonFields,
        author_id: clampString(uid, BLUEPRINT_LIMITS.idMax),
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await client.from('menus').update(commonFields).eq('id', docId);
    if (error) throw new Error(error.message);
  }

  notifyTableChanged('menus');
}

export async function deleteMenuItemSupabase(id: string): Promise<void> {
  const client = getClient();
  const { error } = await client.from('menus').delete().eq('id', id);
  if (error) throw new Error(error.message);
  notifyTableChanged('menus');
}

export async function saveCmsPageSupabase(
  page: Omit<CmsPage, 'createdAt' | 'updatedAt' | 'authorId'>,
  uid: string,
  isNew: boolean
): Promise<void> {
  const client = getClient();
  const cleanSlug = sanitizeSlug(page.slug || page.title, true);
  const docId = sanitizeId(page.id || cleanSlug);

  const commonFields = {
    slug: cleanSlug,
    title: clampString(page.title, BLUEPRINT_LIMITS.pageTitleMax, 'Nova Página'),
    seo_description: clampString(page.seoDescription, BLUEPRINT_LIMITS.seoDescriptionMax),
    status: page.status === 'draft' ? 'draft' : 'published',
    show_in_sitemap: Boolean(page.showInSitemap),
    blocks: sanitizeBlocks(page.blocks),
    updated_at: new Date().toISOString(),
  };

  if (isNew) {
    const { error } = await client.from('pages').upsert(
      {
        id: docId,
        ...commonFields,
        author_id: clampString(uid, BLUEPRINT_LIMITS.idMax),
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await client.from('pages').update(commonFields).eq('id', docId);
    if (error) throw new Error(error.message);
  }

  notifyTableChanged('pages');
}

export async function deleteCmsPageSupabase(id: string): Promise<void> {
  const client = getClient();
  const { error } = await client.from('pages').delete().eq('id', id);
  if (error) throw new Error(error.message);
  notifyTableChanged('pages');
}

export async function submitContactMessageSupabase(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const client = getClient();
  const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const { error } = await client.from('contact_messages').insert({
    id,
    name: clampString(input.name, BLUEPRINT_LIMITS.contactNameMax),
    email: clampString(input.email, BLUEPRINT_LIMITS.contactEmailMax),
    subject: clampString(input.subject, BLUEPRINT_LIMITS.contactSubjectMax),
    message: clampString(input.message, BLUEPRINT_LIMITS.contactMessageMax),
    status: 'new',
  });
  if (error) throw new Error(error.message);
  notifyTableChanged('contact_messages');
}

export async function updateContactMessageStatusSupabase(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  const client = getClient();
  const { error } = await client.from('contact_messages').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
  notifyTableChanged('contact_messages');
}

export async function deleteContactMessageSupabase(id: string): Promise<void> {
  const client = getClient();
  const { error } = await client.from('contact_messages').delete().eq('id', id);
  if (error) throw new Error(error.message);
  notifyTableChanged('contact_messages');
}

export async function addAdminUserSupabase(
  input: { uid: string; email: string; name: string; role: 'admin' | 'editor' },
  currentUid: string
): Promise<void> {
  const client = getClient();
  const cleanEmail = clampString(input.email, 120).toLowerCase();
  const cleanName = clampString(input.name, 100);
  const cleanAddedBy = clampString(currentUid, BLUEPRINT_LIMITS.idMax);
  const cleanUid = sanitizeId(input.uid || `adm-${cleanEmail}`);

  const { data: existingByEmail, error: lookupError } = await client
    .from('admins')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();

  if (lookupError) throw new Error(lookupError.message);

  if (existingByEmail?.id) {
    const { error: updateError } = await client
      .from('admins')
      .update({
        name: cleanName,
        role: input.role,
        added_by: cleanAddedBy,
      })
      .eq('id', existingByEmail.id);

    if (updateError) throw new Error(updateError.message);
  } else {
    const { error } = await client.from('admins').upsert(
      {
        id: cleanUid,
        email: cleanEmail,
        name: cleanName,
        role: input.role,
        added_by: cleanAddedBy,
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  }

  notifyTableChanged('admins');
}

export async function removeAdminUserSupabase(uid: string): Promise<void> {
  const client = getClient();
  const { error } = await client.from('admins').delete().eq('id', uid);
  if (error) throw new Error(error.message);
  notifyTableChanged('admins');
}

export async function seedAlemDoRecreioDefaultsSupabase(
  uid: string,
  overwriteExisting = false
): Promise<number> {
  const client = getClient();
  let writtenCount = 0;

  const [settingsRes, menusRes, pagesRes] = await Promise.all([
    client.from('site_settings').select('id').eq('id', 'global').maybeSingle(),
    client.from('menus').select('id'),
    client.from('pages').select('id'),
  ]);

  if (settingsRes.error) throw new Error(settingsRes.error.message);
  if (menusRes.error) throw new Error(menusRes.error.message);
  if (pagesRes.error) throw new Error(pagesRes.error.message);

  const existingMenus = new Set((menusRes.data || []).map((r) => String(r.id)));
  const existingPages = new Set((pagesRes.data || []).map((r) => String(r.id)));

  if (!settingsRes.data || overwriteExisting) {
    await saveSiteSettingsSupabase(DEFAULT_SITE_SETTINGS, uid);
    writtenCount += 1;
  }

  for (const menu of DEFAULT_MENUS) {
    if (!existingMenus.has(menu.id) || overwriteExisting) {
      await saveMenuItemSupabase(menu, uid, !existingMenus.has(menu.id));
      writtenCount += 1;
    }
  }

  for (const page of DEFAULT_PAGES) {
    if (!existingPages.has(page.id) || overwriteExisting) {
      await saveCmsPageSupabase(page, uid, !existingPages.has(page.id));
      writtenCount += 1;
    }
  }

  return writtenCount;
}
