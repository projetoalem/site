import type React from 'react';
import {
  BlockBackgroundKey,
  BrandAccentKey,
  CardBackgroundKey,
  ColorOverrideKey,
  PageBlock,
  resolveBlockBackgroundKey,
  SiteSettings,
  TextAlignKey,
} from '../types/cms';

export interface PaletteOption<T extends string> {
  key: T;
  label: string;
  hex: string;
}

export interface ColorOverrideOption {
  key: ColorOverrideKey;
  label: string;
  hex?: string;
}

export interface BlockTheme {
  bgKey: BlockBackgroundKey;
  accentKey: BrandAccentKey;
  solidBgHex: string;
  bgHex: string;
  isDarkBg: boolean;
  headingClass: string;
  bodyClass: string;
  proseClass: string;
  mutedClass: string;
  headingStyle?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
  proseStyle?: React.CSSProperties;
  mutedStyle?: React.CSSProperties;
  effectiveIsDarkTextBase: boolean;
  borderClass: string;
  barColor: string;
  kickerColor: string;
  accentRaw: string;
  cardAccentColor: string;
  buttonBg: string;
  buttonText: string;
  inlineButtonColor: string;
  buttonBorderClass: string;
}

export interface CardTheme {
  cardBgKey: CardBackgroundKey;
  cardAccentKey: BrandAccentKey;
  cardTransparency: number;
  solidBgHex: string;
  bgHex: string;
  isDark: boolean;
  surfaceClass: string;
  borderClass: string;
  dividerClass: string;
  titleClass: string;
  bodyClass: string;
  metaClass: string;
  titleStyle?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
  metaStyle?: React.CSSProperties;
  actionColor: string;
  buttonBg: string;
  buttonText: string;
  buttonBorderClass: string;
  getBarColor: (index: number) => string;
}

export interface CardModalTheme {
  solidBgHex: string;
  bgHex: string;
  headerBgHex: string;
  isDark: boolean;
  borderClass: string;
  dividerClass: string;
  closeBtnClass: string;
  titleStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  metaStyle: React.CSSProperties;
  buttonBg: string;
  buttonText: string;
  buttonBorderClass: string;
}

export const BRAND_COLOR_FIELDS: Array<{
  key: 'primaryColor' | 'secondaryColor' | 'accentColor' | 'tealColor' | 'creamColor' | 'headerColor' | 'footerColor';
  label: string;
}> = [
  { key: 'primaryColor', label: 'Primária' },
  { key: 'secondaryColor', label: 'Secundária' },
  { key: 'accentColor', label: 'Terciária' },
  { key: 'tealColor', label: 'Quaternária' },
  { key: 'creamColor', label: 'Superfície' },
  { key: 'headerColor', label: 'Cor do Cabeçalho' },
  { key: 'footerColor', label: 'Cor do Rodapé' },
];

export function getBackgroundOptions(settings: SiteSettings): Array<PaletteOption<BlockBackgroundKey>> {
  return [
    { key: 'site_bg', label: 'Imagem do Site', hex: '#FAF8F5' },
    { key: 'white', label: 'Branco', hex: '#FFFFFF' },
    { key: 'neutral', label: 'Off-White', hex: '#FAF8F5' },
    { key: 'cream', label: 'Superfície', hex: settings.creamColor },
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Terciária', hex: settings.accentColor },
    { key: 'teal', label: 'Quaternária', hex: settings.tealColor },
  ];
}

export function getAccentOptions(settings: SiteSettings): Array<PaletteOption<BrandAccentKey>> {
  return [
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Terciária', hex: settings.accentColor },
    { key: 'teal', label: 'Quaternária', hex: settings.tealColor },
  ];
}

export function getColorOverrideOptions(settings: SiteSettings): ColorOverrideOption[] {
  return [
    { key: 'auto', label: 'Automático (contraste)' },
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Terciária', hex: settings.accentColor },
    { key: 'teal', label: 'Quaternária', hex: settings.tealColor },
    { key: 'cream', label: 'Superfície', hex: settings.creamColor },
    { key: 'white', label: 'Branco', hex: '#FFFFFF' },
    { key: 'dark', label: 'Escuro', hex: '#1C1917' },
  ];
}

export function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.2;
  const channels = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function isDarkHex(hex: string): boolean {
  return getRelativeLuminance(hex) <= 0.38;
}

export function darkenHex(hex: string, factor = 0.56): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * factor)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export function getContrastText(bgHex: string): string {
  return getRelativeLuminance(bgHex) > 0.38 ? '#1C1917' : '#FFFFFF';
}

export function getTextAlignClass(align?: TextAlignKey): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return 'text-left';
}

export function resolveOverrideHex(
  key: ColorOverrideKey | undefined,
  settings: SiteSettings
): string | null {
  if (!key || key === 'auto') return null;
  if (key === 'purple') return settings.primaryColor;
  if (key === 'magenta') return settings.secondaryColor;
  if (key === 'orange') return settings.accentColor;
  if (key === 'teal') return settings.tealColor;
  if (key === 'cream') return settings.creamColor;
  if (key === 'white') return '#FFFFFF';
  if (key === 'dark') return '#1C1917';
  return null;
}

function resolveAccentHex(key: BrandAccentKey, settings: SiteSettings): string {
  if (key === 'magenta') return settings.secondaryColor;
  if (key === 'orange') return settings.accentColor;
  if (key === 'teal') return settings.tealColor;
  if (key === 'cream') return settings.creamColor;
  return settings.primaryColor;
}

function pickReadableLinkColor(
  accentKey: BrandAccentKey,
  bgKey: string,
  bgIsDark: boolean,
  settings: SiteSettings
): string {
  const accentRaw = resolveAccentHex(accentKey, settings);
  const sameColor = bgKey === (accentKey as string);
  if (bgIsDark) {
    if (!sameColor && getRelativeLuminance(accentRaw) > 0.18) {
      return accentRaw;
    }
    return settings.creamColor;
  }
  if (sameColor || accentKey === 'cream') {
    return settings.primaryColor;
  }
  return getRelativeLuminance(accentRaw) > 0.38 ? darkenHex(accentRaw, 0.72) : accentRaw;
}

export function getBlockTheme(block: PageBlock, settings: SiteSettings): BlockTheme {
  const bgKey = resolveBlockBackgroundKey(block);
  const accentKey: BrandAccentKey = block.accent || 'purple';

  const hasSiteBgImage = Boolean(settings.siteBackgroundUrl?.trim());
  const solidBgMap: Record<BlockBackgroundKey, string> = {
    site_bg: '#FAF8F5',
    white: '#FFFFFF',
    neutral: '#FAF8F5',
    cream: settings.creamColor,
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
  };

  const solidBgHex = solidBgMap[bgKey] || '#FFFFFF';
  const transparency = Math.max(
    0,
    Math.min(100, Number(settings.siteBackgroundTransparency ?? 16))
  );
  const alpha = Number(((100 - transparency) / 100).toFixed(2));
  const bgHex = hasSiteBgImage
    ? bgKey === 'site_bg'
      ? `rgba(250, 248, 245, ${Math.min(alpha, 0.45)})`
      : hexToRgba(solidBgHex, alpha)
    : solidBgHex;
  const isDarkBg = bgKey === 'site_bg' ? false : isDarkHex(solidBgHex);
  const accentRaw = resolveAccentHex(accentKey, settings);
  const sameColor = (bgKey as string) === (accentKey as string);

  const autoBarColor = sameColor
    ? isDarkBg
      ? settings.creamColor
      : settings.primaryColor
    : accentKey === 'cream' && !isDarkBg
      ? settings.accentColor
      : accentRaw;
  const barColor = resolveOverrideHex(block.barColorKey, settings) || autoBarColor;

  let autoKickerColor: string;
  if (isDarkBg) {
    autoKickerColor =
      !sameColor && getRelativeLuminance(accentRaw) > 0.18 ? accentRaw : settings.creamColor;
  } else if (accentKey === 'cream') {
    autoKickerColor = settings.primaryColor;
  } else if (bgKey === 'orange' && accentKey === 'orange') {
    autoKickerColor = '#1C1917';
  } else {
    autoKickerColor =
      getRelativeLuminance(accentRaw) > 0.34 ? darkenHex(accentRaw, 0.78) : accentRaw;
  }
  const kickerColor = resolveOverrideHex(block.kickerColorKey, settings) || autoKickerColor;

  const cardAccentColor =
    accentKey === 'cream'
      ? settings.primaryColor
      : getRelativeLuminance(accentRaw) > 0.38
        ? darkenHex(accentRaw, 0.72)
        : accentRaw;

  const buttonOverrideHex = resolveOverrideHex(block.buttonColorKey, settings);
  const buttonBg = buttonOverrideHex || accentRaw;
  const buttonText = getContrastText(buttonBg);
  const inlineButtonColor =
    buttonOverrideHex || pickReadableLinkColor(accentKey, bgKey, isDarkBg, settings);
  const buttonSameAsBg = buttonBg.toLowerCase() === solidBgHex.toLowerCase();
  const buttonBorderClass = buttonSameAsBg
    ? 'border border-black/25 shadow-xs'
    : 'border border-black/15';

  const overrideTextHex = resolveOverrideHex(block.textColorKey, settings);
  const headingStyle = overrideTextHex ? { color: overrideTextHex } : undefined;
  const bodyStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.92) }
    : undefined;
  const proseStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.94) }
    : undefined;
  const mutedStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.78) }
    : undefined;
  const effectiveIsDarkTextBase = overrideTextHex
    ? getRelativeLuminance(overrideTextHex) > 0.38
    : isDarkBg;

  return {
    bgKey,
    accentKey,
    solidBgHex,
    bgHex,
    isDarkBg,
    headingClass: isDarkBg ? 'text-white' : 'text-stone-900',
    bodyClass: isDarkBg ? 'text-white/90' : 'text-stone-600',
    proseClass: isDarkBg ? 'text-white/90' : 'text-stone-700',
    mutedClass: isDarkBg ? 'text-white/75' : 'text-stone-500',
    headingStyle,
    bodyStyle,
    proseStyle,
    mutedStyle,
    effectiveIsDarkTextBase,
    borderClass: isDarkBg ? 'border-black/20' : 'border-stone-900/12',
    barColor,
    kickerColor,
    accentRaw,
    cardAccentColor,
    buttonBg,
    buttonText,
    inlineButtonColor,
    buttonBorderClass,
  };
}

export function getCardTheme(
  block: PageBlock,
  settings: SiteSettings,
  sectionIsDark = false
): CardTheme {
  const cardBgKey: CardBackgroundKey = block.cardBackground || 'white';
  const cardAccentKey: BrandAccentKey = block.cardAccent || block.accent || 'purple';
  const cardBgMap: Record<CardBackgroundKey, string> = {
    white: '#FFFFFF',
    neutral: '#FAF8F5',
    cream: settings.creamColor,
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
  };
  const solidBgHex = cardBgMap[cardBgKey] || '#FFFFFF';
  const cardTransparency = Math.max(
    0,
    Math.min(100, Number(block.cardTransparency ?? 0))
  );
  const cardAlpha = Number(((100 - cardTransparency) / 100).toFixed(2));
  const bgHex = cardTransparency > 0 ? hexToRgba(solidBgHex, cardAlpha) : solidBgHex;
  const isDark =
    cardTransparency >= 55 ? sectionIsDark : isDarkHex(solidBgHex);

  const effectiveBgKey = cardTransparency >= 55 ? resolveBlockBackgroundKey(block) : cardBgKey;
  const overrideTextHex = resolveOverrideHex(block.cardTextColorKey, settings);
  const overrideMetaHex = resolveOverrideHex(block.cardMetaColorKey, settings);
  const overrideBarHex = resolveOverrideHex(block.cardBarColorKey, settings);
  const overrideCardButtonHex = resolveOverrideHex(block.cardButtonColorKey, settings);
  const blockButtonOverrideHex = resolveOverrideHex(block.buttonColorKey, settings);

  const titleStyle = overrideTextHex ? { color: overrideTextHex } : undefined;
  const bodyStyle = overrideTextHex
    ? { color: hexToRgba(overrideTextHex, 0.9) }
    : undefined;
  const metaStyle = overrideMetaHex
    ? { color: overrideMetaHex }
    : overrideTextHex
      ? { color: hexToRgba(overrideTextHex, 0.78) }
      : undefined;

  const actionColor =
    overrideCardButtonHex ||
    (block.cardAccent
      ? pickReadableLinkColor(block.cardAccent, effectiveBgKey, isDark, settings)
      : blockButtonOverrideHex ||
        pickReadableLinkColor(cardAccentKey, effectiveBgKey, isDark, settings));

  const cardAccentRaw = resolveAccentHex(cardAccentKey, settings);
  const autoCardButtonBg =
    (effectiveBgKey as string) === (cardAccentKey as string)
      ? isDark
        ? settings.creamColor
        : settings.primaryColor
      : cardAccentKey === 'cream' && !isDark
        ? settings.primaryColor
        : cardAccentRaw;
  const buttonBg =
    overrideCardButtonHex ||
    (!block.cardAccent && blockButtonOverrideHex) ||
    autoCardButtonBg;
  const buttonText = getContrastText(buttonBg);
  const buttonSameAsCard = buttonBg.toLowerCase() === solidBgHex.toLowerCase();
  const buttonBorderClass = buttonSameAsCard
    ? isDark
      ? 'border border-white/35 shadow-xs'
      : 'border border-black/25 shadow-xs'
    : 'border border-black/15';

  const palette = [
    settings.primaryColor,
    settings.secondaryColor,
    settings.accentColor,
    settings.tealColor,
  ];

  const getBarColor = (index: number): string => {
    if (overrideBarHex) return overrideBarHex;
    const rawBar =
      cardAccentKey === 'cream'
        ? palette[index % palette.length]
        : resolveAccentHex(cardAccentKey, settings);
    const sameCardAndAccent = (effectiveBgKey as string) === (cardAccentKey as string);
    if (sameCardAndAccent) {
      return isDark ? settings.creamColor : settings.primaryColor;
    }
    if (isDark && getRelativeLuminance(rawBar) < 0.22) {
      return settings.creamColor;
    }
    return rawBar;
  };

  return {
    cardBgKey,
    cardAccentKey,
    cardTransparency,
    solidBgHex,
    bgHex,
    isDark,
    surfaceClass: '',
    borderClass: cardTransparency >= 100 ? 'border-transparent' : 'border-stone-900/15',
    dividerClass: isDark ? 'border-black/20' : 'border-stone-900/10',
    titleClass: isDark ? 'text-white' : 'text-stone-900',
    bodyClass: isDark ? 'text-white/90' : 'text-stone-600',
    metaClass: isDark ? 'text-white/75' : 'text-stone-500',
    titleStyle,
    bodyStyle,
    metaStyle,
    actionColor,
    buttonBg,
    buttonText,
    buttonBorderClass,
    getBarColor,
  };
}

export function getCardModalTheme(
  block: PageBlock | null | undefined,
  settings: SiteSettings
): CardModalTheme {
  if (!block) {
    const buttonBg = settings.primaryColor;
    return {
      solidBgHex: '#FFFFFF',
      bgHex: 'rgba(255, 255, 255, 0.95)',
      headerBgHex: 'rgba(255, 255, 255, 0.92)',
      isDark: false,
      borderClass: 'border-stone-200',
      dividerClass: 'border-stone-200',
      closeBtnClass: 'border-stone-200 text-stone-600 hover:bg-stone-50 hover:text-stone-900',
      titleStyle: { color: '#1C1917' },
      bodyStyle: { color: '#44403C' },
      metaStyle: { color: '#57534E' },
      buttonBg,
      buttonText: getContrastText(buttonBg),
      buttonBorderClass: 'border border-black/10',
    };
  }

  const cardBgKey: CardBackgroundKey = block.cardBackground || 'white';
  const cardBgMap: Record<CardBackgroundKey, string> = {
    white: '#FFFFFF',
    neutral: '#FAF8F5',
    cream: settings.creamColor,
    purple: settings.primaryColor,
    magenta: settings.secondaryColor,
    orange: settings.accentColor,
    teal: settings.tealColor,
  };
  const solidBgHex = cardBgMap[cardBgKey] || '#FFFFFF';
  const modalIsDark = isDarkHex(solidBgHex);
  const bgHex = hexToRgba(solidBgHex, 0.95);
  const headerBgHex = hexToRgba(solidBgHex, 0.92);

  const rawTextOverride = resolveOverrideHex(block.cardTextColorKey, settings);
  const safeTextHex =
    rawTextOverride && isDarkHex(rawTextOverride) !== modalIsDark
      ? rawTextOverride
      : modalIsDark
        ? '#FFFFFF'
        : '#1C1917';

  const rawMetaOverride = resolveOverrideHex(block.cardMetaColorKey, settings);
  const safeMetaHex =
    rawMetaOverride && isDarkHex(rawMetaOverride) !== modalIsDark
      ? rawMetaOverride
      : hexToRgba(safeTextHex, 0.78);

  const cardAccentKey: BrandAccentKey = block.cardAccent || block.accent || 'purple';
  const overrideCardButtonHex = resolveOverrideHex(block.cardButtonColorKey, settings);
  const blockButtonOverrideHex = resolveOverrideHex(block.buttonColorKey, settings);
  const cardAccentRaw = resolveAccentHex(cardAccentKey, settings);
  const autoBtnBg =
    (cardBgKey as string) === (cardAccentKey as string)
      ? modalIsDark
        ? settings.creamColor
        : settings.primaryColor
      : cardAccentKey === 'cream' && !modalIsDark
        ? settings.primaryColor
        : cardAccentRaw;
  const buttonBg =
    overrideCardButtonHex ||
    (!block.cardAccent && blockButtonOverrideHex) ||
    autoBtnBg;
  const buttonText = getContrastText(buttonBg);
  const buttonSameAsModal = buttonBg.toLowerCase() === solidBgHex.toLowerCase();

  return {
    solidBgHex,
    bgHex,
    headerBgHex,
    isDark: modalIsDark,
    borderClass: modalIsDark ? 'border-white/20' : 'border-stone-900/15',
    dividerClass: modalIsDark ? 'border-white/15' : 'border-stone-900/12',
    closeBtnClass: modalIsDark
      ? 'border-white/25 text-white/85 hover:bg-white/10 hover:text-white'
      : 'border-stone-900/15 text-stone-700 hover:bg-stone-900/5 hover:text-stone-900',
    titleStyle: { color: safeTextHex },
    bodyStyle: { color: hexToRgba(safeTextHex, 0.92) },
    metaStyle: { color: safeMetaHex },
    buttonBg,
    buttonText,
    buttonBorderClass: buttonSameAsModal
      ? modalIsDark
        ? 'border border-white/35 shadow-xs'
        : 'border border-black/25 shadow-xs'
      : 'border border-black/15',
  };
}
