export type BrandAccentKey = 'purple' | 'magenta' | 'orange' | 'teal' | 'cream';

export type BlockBackgroundKey =
  | 'site_bg'
  | 'white'
  | 'neutral'
  | 'cream'
  | 'purple'
  | 'magenta'
  | 'orange'
  | 'teal';

export type CardBackgroundKey = Exclude<BlockBackgroundKey, 'site_bg'>;

export type SocialPlatformKey =
  | 'instagram'
  | 'whatsapp'
  | 'facebook'
  | 'linkedin'
  | 'youtube'
  | 'tiktok'
  | 'x'
  | 'threads'
  | 'github'
  | 'website';

export interface SocialLinkItem {
  id: string;
  platform: SocialPlatformKey;
  url: string;
  label?: string;
  visible: boolean;
}

export interface SiteSettings {
  id: string;
  siteName: string;
  tagline: string;
  subtitle: string;
  description: string;
  logoHeaderUrl: string;
  logoFooterUrl: string;
  logoVerticalUrl: string;
  faviconUrl: string;
  siteBackgroundUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tealColor: string;
  creamColor: string;
  headerColor: string;
  footerColor: string;
  siteBackgroundTransparency: number;
  contactEmail: string;
  contactPhone: string;
  locationText: string;
  socialLinks?: SocialLinkItem[];
  footerText: string;
  ctaLabel: string;
  ctaTarget: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type MenuLocation = 'header' | 'footer';
export type MenuLinkType = 'page' | 'external';

export interface MenuItem {
  id: string;
  label: string;
  location: MenuLocation;
  linkType: MenuLinkType;
  target: string;
  order: number;
  parentId: string;
  visible: boolean;
  openInNewTab: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  authorId?: string;
}

export type BlockType =
  | 'hero'
  | 'pillars'
  | 'cards_grid'
  | 'rich_text'
  | 'gallery'
  | 'logo_strip'
  | 'video_embed'
  | 'html_embed'
  | 'cta_banner'
  | 'contact_section';

export type TextAlignKey = 'left' | 'center' | 'right' | 'justify';

export type RichTextImagePosition = 'right' | 'left' | 'above' | 'middle' | 'below';

export type RichTextImageSize = 'auto' | 'sm' | 'md' | 'lg' | 'original';

export type RichTextVideoSize = 'auto' | 'sm' | 'md' | 'lg';

export type ColorOverrideKey =
  | 'auto'
  | 'purple'
  | 'magenta'
  | 'orange'
  | 'teal'
  | 'cream'
  | 'white'
  | 'dark';

export type CardActionStyle = 'link' | 'button';

export interface PageBlockSubItem {
  title: string;
  description: string;
  descriptionAlign?: TextAlignKey;
  category?: string;
  meta: string;
  imageUrl: string;
  fullText?: string;
  fullTextAlign?: TextAlignKey;
  linkUrl?: string;
  linkLabel?: string;
}

export interface PageBlock {
  id: string;
  type: BlockType;
  hidden?: boolean;
  heading: string;
  subheading: string;
  body: string;
  bodyAlign?: TextAlignKey;
  background?: BlockBackgroundKey;
  cardBackground?: CardBackgroundKey;
  cardTransparency?: number;
  cardAccent?: BrandAccentKey;
  cardActionStyle?: CardActionStyle;
  cardTextColorKey?: ColorOverrideKey;
  cardMetaColorKey?: ColorOverrideKey;
  cardBarColorKey?: ColorOverrideKey;
  cardButtonColorKey?: ColorOverrideKey;
  accent: BrandAccentKey;
  textColorKey?: ColorOverrideKey;
  kickerColorKey?: ColorOverrideKey;
  barColorKey?: ColorOverrideKey;
  buttonColorKey?: ColorOverrideKey;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  imagePosition?: RichTextImagePosition;
  imageSize?: RichTextImageSize;
  imageCaption?: string;
  videoUrl?: string;
  videoPosition?: RichTextImagePosition;
  videoSize?: RichTextVideoSize;
  videoCaption?: string;
  columns?: 2 | 3 | 4 | 5 | 6;
  imageFit?: 'cover' | 'contain';
  logoSize?: 'sm' | 'md' | 'lg' | 'xl';
  hideFilters?: boolean;
  items: PageBlockSubItem[];
}

export interface SelectedCardDetail {
  item: PageBlockSubItem;
  block: PageBlock;
}

export type PublishStatus = 'published' | 'draft';

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  seoDescription: string;
  status: PublishStatus;
  showInSitemap: boolean;
  blocks: PageBlock[];
  createdAt?: unknown;
  updatedAt?: unknown;
  authorId?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'editor';
  addedBy: string;
  createdAt?: unknown;
}

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  hero: 'Capa / Hero',
  pillars: 'Cartões Compactos (Sem Foto)',
  cards_grid: 'Cartões com Foto & Leitura',
  rich_text: 'Texto / Notícia / Ficha Técnica',
  gallery: 'Galeria de Fotos',
  logo_strip: 'Faixa de Logos / Parceiros',
  video_embed: 'Vídeo (YouTube / Vimeo)',
  html_embed: 'HTML / Embed Externo',
  cta_banner: 'Banner de Chamada (CTA)',
  contact_section: 'Seção de Contato',
};

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  pageSlugPattern: /^[a-z0-9/-]+$/,
  hexColorPattern: /^#[0-9A-Fa-f]{6}$/,
  siteNameMax: 80,
  taglineMax: 160,
  subtitleMax: 160,
  descriptionMax: 400,
  urlMax: 500,
  menuLabelMax: 50,
  menuTargetMax: 200,
  pageTitleMax: 120,
  seoDescriptionMax: 300,
  blocksMax: 20,
  contactEmailMax: 120,
};

export function sanitizeSlug(input: string, allowSlash = false): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(allowSlash ? /[^a-z0-9/-]+/g : /[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return normalized.slice(0, 80) || 'pagina';
}

export function sanitizeId(input: string): string {
  const cleaned = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, BLUEPRINT_LIMITS.idMax) || `doc-${Date.now()}`;
}

export function resolveBlockBackgroundKey(block: PageBlock): BlockBackgroundKey {
  if (block.background) return block.background;
  if (block.type === 'cta_banner') {
    return block.accent;
  }
  if (block.accent === 'cream') {
    return 'cream';
  }
  if (
    block.type === 'pillars' ||
    block.type === 'cards_grid' ||
    block.type === 'video_embed' ||
    block.type === 'contact_section'
  ) {
    return 'neutral';
  }
  return 'white';
}
