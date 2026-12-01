import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Monitor,
  Plus,
  Save,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { deleteCmsPage, saveCmsPage } from '../../services/cmsService';
import {
  BLOCK_TYPE_LABELS,
  BlockBackgroundKey,
  BlockType,
  BrandAccentKey,
  CardBackgroundKey,
  CmsPage,
  ColorOverrideKey,
  PageBlock,
  PageBlockSubItem,
  PublishStatus,
  resolveBlockBackgroundKey,
  RichTextImageSize,
  SiteSettings,
  sanitizeSlug,
} from '../../types/cms';
import { isSupabaseConfigured } from '../../supabase';
import { parseVideoEmbedUrl } from '../../utils/mediaAndSanitize';
import { CardDetailModal } from '../CardDetailModal';
import { PageBlockRenderer } from '../PageBlockRenderer';
import { ImageUploadField } from './ImageUploadField';
import { RichTextEditorField } from './RichTextEditorField';

interface PageEditorPanelProps {
  pages: CmsPage[];
  settings: SiteSettings;
  uid: string;
  onPreviewSlug: (slug: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const createEmptyBlock = (type: BlockType): PageBlock => ({
  id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  type,
  heading:
    type === 'hero'
      ? 'Título principal da página'
      : type === 'pillars'
        ? 'Pilares do projeto'
        : type === 'cards_grid'
          ? 'Destaques e Atividades'
          : type === 'gallery'
            ? 'Galeria de Fotos'
            : type === 'logo_strip'
              ? 'Parceiros e Apoiadores'
              : type === 'video_embed'
                ? 'Vídeo em Destaque'
                : type === 'html_embed'
                  ? 'Conteúdo Incorporado'
                  : type === 'cta_banner'
                    ? 'Participe desta iniciativa'
                    : type === 'contact_section'
                      ? 'Fale Conosco'
                      : 'Nova seção de conteúdo',
  subheading:
    type === 'html_embed'
      ? ''
      : type === 'logo_strip'
        ? 'Realização & Apoio'
        : 'Subtítulo da seção',
  body:
    type === 'html_embed'
      ? '<h3>Título em HTML</h3>\n<p>Cole aqui seu conteúdo HTML ou iframe de formulário/mapa.</p>'
      : type === 'logo_strip'
        ? ''
        : 'Escreva aqui o texto editorial desta seção.',
  background:
    type === 'cta_banner'
      ? 'purple'
      : type === 'pillars' ||
          type === 'cards_grid' ||
          type === 'video_embed' ||
          type === 'contact_section'
        ? 'neutral'
        : 'white',
  cardBackground: 'white',
  cardTransparency: 0,
  accent: type === 'cta_banner' ? 'orange' : 'purple',
  ctaLabel: type === 'hero' || type === 'cta_banner' ? 'Saiba mais' : '',
  ctaUrl: type === 'hero' || type === 'cta_banner' ? 'contato' : '',
  imageUrl: '',
  videoUrl: '',
  columns: type === 'pillars' || type === 'logo_strip' ? 4 : 3,
  imageFit: type === 'logo_strip' ? 'contain' : 'cover',
  logoSize: type === 'logo_strip' ? 'md' : undefined,
  items:
    type === 'pillars' ||
    type === 'gallery' ||
    type === 'cards_grid' ||
    type === 'logo_strip'
      ? [
          {
            title:
              type === 'pillars'
                ? '01. Novo Cartão'
                : type === 'gallery'
                  ? ''
                  : type === 'logo_strip'
                    ? 'Nome do Parceiro'
                    : 'Novo Destaque',
            description:
              type === 'gallery' || type === 'logo_strip'
                ? ''
                : 'Descrição resumida exibida no cartão.',
            meta:
              type === 'cards_grid'
                ? 'Arte · 2026'
                : type === 'logo_strip'
                  ? 'Apoio'
                  : '',
            imageUrl: '',
            fullText: '',
            linkUrl: '',
            linkLabel: '',
          },
        ]
      : [],
});

function isDarkHexSimple(hex: string): boolean {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.56;
}

function getRelativeLuminanceSimple(hex: string): number {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.2;
  const channels = [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function resolveColorOverrideHex(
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

export const PageEditorPanel: React.FC<PageEditorPanelProps> = ({
  pages,
  settings,
  uid,
  onPreviewSlug,
  onDirtyChange,
}) => {
  const [editingPage, setEditingPage] = useState<CmsPage | null>(null);
  const [initialPageSnapshot, setInitialPageSnapshot] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newBlockType, setNewBlockType] = useState<BlockType>('rich_text');
  const [editorViewMode, setEditorViewMode] = useState<'edit' | 'preview'>('edit');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewCard, setPreviewCard] = useState<PageBlockSubItem | null>(null);
  const [previewLinkNotice, setPreviewLinkNotice] = useState<string | null>(null);
  const [itemActionModes, setItemActionModes] = useState<
    Record<string, 'none' | 'page' | 'external'>
  >({});
  const [expandedFineColors, setExpandedFineColors] = useState<Record<string, boolean>>({});
  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({});
  const [copyHint, setCopyHint] = useState<string | null>(null);

  const backgroundOptions: Array<{ key: BlockBackgroundKey; label: string; hex: string }> = [
    { key: 'site_bg', label: 'Imagem do Site', hex: '#FAF8F5' },
    { key: 'white', label: 'Branco', hex: '#FFFFFF' },
    { key: 'neutral', label: 'Off-White', hex: '#FAF8F5' },
    { key: 'cream', label: 'Superfície', hex: settings.creamColor },
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Acento', hex: settings.accentColor },
    { key: 'teal', label: 'Apoio', hex: settings.tealColor },
  ];

  const accentOptions: Array<{ key: BrandAccentKey; label: string; hex: string }> = [
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Acento', hex: settings.accentColor },
    { key: 'teal', label: 'Apoio', hex: settings.tealColor },
  ];

  const colorOverrideOptions: Array<{ key: ColorOverrideKey; label: string; hex?: string }> = [
    { key: 'auto', label: 'Automático (contraste)' },
    { key: 'purple', label: 'Primária', hex: settings.primaryColor },
    { key: 'magenta', label: 'Secundária', hex: settings.secondaryColor },
    { key: 'orange', label: 'Acento', hex: settings.accentColor },
    { key: 'teal', label: 'Apoio', hex: settings.tealColor },
    { key: 'cream', label: 'Superfície', hex: settings.creamColor },
    { key: 'white', label: 'Branco', hex: '#FFFFFF' },
    { key: 'dark', label: 'Escuro', hex: '#1C1917' },
  ];

  const isDirty = useMemo(() => {
    if (!editingPage || initialPageSnapshot === null) return false;
    return JSON.stringify(editingPage) !== initialPageSnapshot;
  }, [editingPage, initialPageSnapshot]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const startNewPage = () => {
    const starterBlock = createEmptyBlock('rich_text');
    const draftPage: CmsPage = {
      id: '',
      slug: '',
      title: '',
      seoDescription: '',
      status: 'draft',
      showInSitemap: true,
      blocks: [starterBlock],
    };
    setIsNew(true);
    setConfirmDiscard(false);
    setNotice(null);
    setCopyHint(null);
    setErrorMsg(null);
    setEditorViewMode('edit');
    setPreviewLinkNotice(null);
    setItemActionModes({});
    setExpandedFineColors({});
    setExpandedBlocks({ [starterBlock.id]: true });
    setInitialPageSnapshot(JSON.stringify(draftPage));
    setEditingPage(draftPage);
  };

  const startEditPage = (page: CmsPage) => {
    const cloned = JSON.parse(JSON.stringify(page)) as CmsPage;
    setIsNew(false);
    setConfirmDiscard(false);
    setNotice(null);
    setCopyHint(null);
    setErrorMsg(null);
    setEditorViewMode('edit');
    setPreviewLinkNotice(null);
    setItemActionModes({});
    setExpandedFineColors({});
    setExpandedBlocks({});
    setInitialPageSnapshot(JSON.stringify(cloned));
    setEditingPage(cloned);
  };

  const duplicatePage = (page: CmsPage) => {
    const existingSlugs = new Set(pages.map((p) => p.slug));
    const baseSlug = sanitizeSlug(`${page.slug}-copia`, true);
    let candidateSlug = baseSlug;
    let counter = 2;
    while (existingSlugs.has(candidateSlug)) {
      candidateSlug = sanitizeSlug(`${page.slug}-copia-${counter}`, true);
      counter += 1;
    }

    const cloned = JSON.parse(JSON.stringify(page)) as CmsPage;
    const nowStamp = Date.now();
    cloned.id = '';
    cloned.title = `${page.title} (Cópia)`.slice(0, 120);
    cloned.slug = candidateSlug;
    cloned.status = 'draft';
    cloned.blocks = (cloned.blocks || []).map((block, bIdx) => ({
      ...block,
      id: `block-${nowStamp}-${bIdx}-${Math.random().toString(36).slice(2, 6)}`,
    }));

    setIsNew(true);
    setConfirmDiscard(false);
    setNotice(null);
    setErrorMsg(null);
    setEditorViewMode('edit');
    setPreviewLinkNotice(null);
    setItemActionModes({});
    setExpandedFineColors({});
    setExpandedBlocks({});
    setCopyHint(
      `Cópia criada a partir de "${page.title}". Ajuste o título, o slug e clique em Salvar Página quando finalizar.`
    );
    setInitialPageSnapshot(JSON.stringify(cloned));
    setEditingPage(cloned);
  };

  const handleCancelEdit = () => {
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    setEditingPage(null);
    setInitialPageSnapshot(null);
    setConfirmDiscard(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    setSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const slug = sanitizeSlug(editingPage.slug || editingPage.title, true);
      await saveCmsPage(
        {
          ...editingPage,
          slug,
          id: editingPage.id || slug,
        },
        uid,
        isNew
      );
      setNotice('Página salva no banco de dados com sucesso.');
      setEditingPage(null);
      setInitialPageSnapshot(null);
      setConfirmDiscard(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar a página no banco de dados.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteCmsPage(id);
      setConfirmDeleteId(null);
      setNotice('Página removida.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao excluir página.');
    }
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    if (!editingPage) return;
    const next = [...editingPage.blocks];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    setEditingPage({ ...editingPage, blocks: next });
  };

  const updateBlock = (index: number, patch: Partial<PageBlock>) => {
    if (!editingPage) return;
    const next = editingPage.blocks.map((b, i) => (i === index ? { ...b, ...patch } : b));
    setEditingPage({ ...editingPage, blocks: next });
  };

  const duplicateBlock = (index: number) => {
    if (!editingPage || editingPage.blocks.length >= 20) return;
    const source = editingPage.blocks[index];
    if (!source) return;
    const cloned = JSON.parse(JSON.stringify(source)) as PageBlock;
    cloned.id = `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next = [...editingPage.blocks];
    next.splice(index + 1, 0, cloned);
    setEditingPage({ ...editingPage, blocks: next });
    setExpandedBlocks((prev) => ({ ...prev, [cloned.id]: true }));
  };

  const removeBlock = (index: number) => {
    if (!editingPage) return;
    setEditingPage({
      ...editingPage,
      blocks: editingPage.blocks.filter((_, i) => i !== index),
    });
  };

  const updateSubItem = (
    blockIndex: number,
    itemIndex: number,
    patch: Partial<PageBlockSubItem>
  ) => {
    if (!editingPage) return;
    const block = editingPage.blocks[blockIndex];
    const items = block.items.map((it, idx) => (idx === itemIndex ? { ...it, ...patch } : it));
    updateBlock(blockIndex, { items });
  };

  const addSubItem = (blockIndex: number) => {
    if (!editingPage) return;
    const block = editingPage.blocks[blockIndex];
    updateBlock(blockIndex, {
      items: [
        ...block.items,
        {
          title:
            block.type === 'video_embed'
              ? 'Vídeo Complementar'
              : block.type === 'gallery'
                ? ''
                : block.type === 'logo_strip'
                  ? 'Novo Parceiro'
                  : 'Novo item',
          description: '',
          meta: '',
          imageUrl: '',
          fullText: '',
          linkUrl: '',
          linkLabel: '',
        },
      ],
    });
  };

  const moveSubItem = (blockIndex: number, itemIndex: number, dir: -1 | 1) => {
    if (!editingPage) return;
    const block = editingPage.blocks[blockIndex];
    const target = itemIndex + dir;
    if (target < 0 || target >= block.items.length) return;
    const nextItems = [...block.items];
    const [moved] = nextItems.splice(itemIndex, 1);
    nextItems.splice(target, 0, moved);

    setItemActionModes((prev) => {
      const next = { ...prev };
      const keyA = `${block.id}-${itemIndex}`;
      const keyB = `${block.id}-${target}`;
      const valA = prev[keyA];
      const valB = prev[keyB];
      if (valB !== undefined) next[keyA] = valB;
      else delete next[keyA];
      if (valA !== undefined) next[keyB] = valA;
      else delete next[keyB];
      return next;
    });

    updateBlock(blockIndex, { items: nextItems });
  };

  const removeSubItem = (blockIndex: number, itemIndex: number) => {
    if (!editingPage) return;
    const block = editingPage.blocks[blockIndex];
    setItemActionModes((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`${block.id}-`)) {
          delete next[key];
        }
      });
      return next;
    });
    updateBlock(blockIndex, {
      items: block.items.filter((_, idx) => idx !== itemIndex),
    });
  };

  if (editingPage) {
    const rawSiteBg = (settings.siteBackgroundUrl || '').trim();
    const allowBlobPreview = import.meta.env.DEV && !isSupabaseConfigured;
    const safeSiteBg =
      rawSiteBg &&
      (/^https?:\/\//i.test(rawSiteBg) ||
        rawSiteBg.startsWith('/') ||
        (allowBlobPreview && rawSiteBg.startsWith('blob:')))
        ? encodeURI(rawSiteBg).replace(/"/g, '%22')
        : '';
    const availablePages = [...pages].sort((a, b) => a.title.localeCompare(b.title));
    const cardBackgroundOptions: Array<{ key: CardBackgroundKey; label: string; hex: string }> =
      backgroundOptions.filter((opt): opt is { key: CardBackgroundKey; label: string; hex: string } =>
        opt.key !== 'site_bg'
      );

    return (
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-stone-200 rounded-xl p-5">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              {isNew ? 'Nova Página Modular' : `Editando: ${editingPage.title}`}
            </h2>
            <p className="text-xs text-stone-500">
              Monte os blocos e alterne para Visualizar para conferir o resultado antes de salvar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-stone-100 rounded-lg border border-stone-200 mr-1">
              <button
                type="button"
                onClick={() => {
                  setEditorViewMode('edit');
                  setPreviewLinkNotice(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  editorViewMode === 'edit'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Editar Blocos
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorViewMode('preview');
                  setPreviewLinkNotice(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  editorViewMode === 'preview'
                    ? 'bg-white text-[#4A1D51] shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Visualizar
              </button>
            </div>
            {confirmDiscard ? (
              <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                <span className="text-[11px] font-medium text-amber-900">Descartar alterações?</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPage(null);
                    setInitialPageSnapshot(null);
                    setConfirmDiscard(false);
                  }}
                  className="px-2 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded hover:bg-rose-700"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="px-2 py-1 text-[11px] font-medium text-stone-700 bg-white border border-stone-200 rounded hover:bg-stone-50"
                >
                  Continuar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg"
              >
                <X className="w-4 h-4" />
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar Página'}
            </button>
          </div>
        </div>

        {copyHint && (
          <div className="flex items-center justify-between gap-2 p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
            <span>{copyHint}</span>
            <button
              type="button"
              onClick={() => setCopyHint(null)}
              className="text-sky-700 hover:underline font-medium shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {editorViewMode === 'preview' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-stone-200 rounded-xl px-4 py-3">
              <div className="text-xs text-stone-600">
                {(() => {
                  const hiddenCount = editingPage.blocks.filter((b) => b.hidden).length;
                  const visibleCount = editingPage.blocks.length - hiddenCount;
                  return (
                    <>
                      <span className="font-semibold text-stone-900">
                        Pré-visualização ao vivo
                      </span>{' '}
                      — inclui alterações ainda não salvas ({visibleCount} visíveis
                      {hiddenCount > 0 ? `, ${hiddenCount} oculto(s)` : ''})
                    </>
                  );
                })()}
              </div>
              <div className="inline-flex items-center p-1 bg-stone-100 rounded-lg border border-stone-200">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Computador
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Celular
                </button>
              </div>
            </div>

            {previewLinkNotice && (
              <div className="flex items-center justify-between gap-2 p-3 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
                <span>{previewLinkNotice}</span>
                <button
                  type="button"
                  onClick={() => setPreviewLinkNotice(null)}
                  className="text-sky-700 hover:underline font-medium shrink-0"
                >
                  Fechar aviso
                </button>
              </div>
            )}

            <div className="bg-stone-200/70 border border-stone-300 rounded-2xl p-2 sm:p-4 overflow-x-auto">
              <div
                className={`mx-auto bg-[#FAF8F5] text-[#1C1917] rounded-xl overflow-hidden border border-stone-200 shadow-sm transition-all ${
                  previewDevice === 'mobile' ? 'max-w-[390px]' : 'w-full'
                } ${safeSiteBg ? 'bg-cover bg-center' : ''}`}
                style={safeSiteBg ? { backgroundImage: `url("${safeSiteBg}")` } : undefined}
              >
                <PageBlockRenderer
                  page={editingPage}
                  settings={settings}
                  onNavigatePage={(targetSlug) =>
                    setPreviewLinkNotice(
                      `Clique em botão/cartão detectado: destino configurado para a página "/${targetSlug}". (Na pré-visualização você permanece no editor para não perder alterações.)`
                    )
                  }
                  onSelectCard={setPreviewCard}
                />
              </div>
            </div>

            <CardDetailModal
              item={previewCard}
              settings={settings}
              onClose={() => setPreviewCard(null)}
              onNavigatePage={(targetSlug) =>
                setPreviewLinkNotice(
                  `Botão do cartão configurado para a página "/${targetSlug}".`
                )
              }
            />
          </div>
        ) : (
          <>
        {/* Page Metadata */}
        <div className="bg-white border border-stone-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Título da Página
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={editingPage.title}
              onChange={(e) =>
                setEditingPage({
                  ...editingPage,
                  title: e.target.value,
                  slug: isNew ? sanitizeSlug(e.target.value, true) : editingPage.slug,
                })
              }
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Slug / Rota (ex.: home, sobre, programacao)
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={editingPage.slug}
              onChange={(e) =>
                setEditingPage({ ...editingPage, slug: sanitizeSlug(e.target.value, true) })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Status de Publicação
            </label>
            <select
              value={editingPage.status}
              onChange={(e) =>
                setEditingPage({ ...editingPage, status: e.target.value as PublishStatus })
              }
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
            >
              <option value="published">Publicado (visível ao público)</option>
              <option value="draft">Rascunho (somente admin)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Descrição SEO
            </label>
            <input
              type="text"
              maxLength={300}
              value={editingPage.seoDescription}
              onChange={(e) => setEditingPage({ ...editingPage, seoDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-2 pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-stone-700">
                Aplicar fundo em toda a página (opcional)
              </p>
              <p className="text-[11px] text-stone-500">
                {(() => {
                  const resolved = editingPage.blocks.map((b) => resolveBlockBackgroundKey(b));
                  const uniform =
                    resolved.length > 0 && resolved.every((bg) => bg === resolved[0])
                      ? resolved[0]
                      : null;
                  if (uniform) {
                    const label = backgroundOptions.find((o) => o.key === uniform)?.label || uniform;
                    return `Todos os blocos estão usando "${label}" (você também pode personalizar cada bloco abaixo).`;
                  }
                  return 'Blocos com cores mistas abaixo. Clique em uma opção para aplicar a mesma cor/fundo em todos os blocos.';
                })()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {backgroundOptions.map((opt) => {
                const resolved = editingPage.blocks.map((b) => resolveBlockBackgroundKey(b));
                const uniform =
                  resolved.length > 0 && resolved.every((bg) => bg === resolved[0])
                    ? resolved[0]
                    : null;
                const isSelected = uniform === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setEditingPage({
                        ...editingPage,
                        blocks: editingPage.blocks.map((b) => ({ ...b, background: opt.key })),
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-stone-300 shrink-0"
                      style={
                        opt.key === 'site_bg' && settings.siteBackgroundUrl?.trim()
                          ? {
                              backgroundImage: `url("${encodeURI(settings.siteBackgroundUrl.trim()).replace(/"/g, '%22')}")`,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                            }
                          : { backgroundColor: opt.hex }
                      }
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modular Block Builder */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-sm font-semibold text-stone-900">
                Blocos da Página ({editingPage.blocks.length}/20)
              </h3>
              {editingPage.blocks.length > 0 && (
                <div className="inline-flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      editingPage.blocks.forEach((b) => {
                        next[b.id] = true;
                      });
                      setExpandedBlocks(next);
                    }}
                    className="px-2 py-1 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 font-medium"
                  >
                    Expandir tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedBlocks({})}
                    className="px-2 py-1 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 font-medium"
                  >
                    Recolher tudo
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={newBlockType}
                onChange={(e) => setNewBlockType(e.target.value as BlockType)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white"
              >
                {(Object.keys(BLOCK_TYPE_LABELS) as BlockType[]).map((type) => (
                  <option key={type} value={type}>
                    {BLOCK_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={editingPage.blocks.length >= 20}
                onClick={() => {
                  const created = createEmptyBlock(newBlockType);
                  setEditingPage({
                    ...editingPage,
                    blocks: [...editingPage.blocks, created],
                  });
                  setExpandedBlocks((prev) => ({ ...prev, [created.id]: true }));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#2E8B8E] hover:opacity-90 rounded-lg disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Bloco
              </button>
            </div>
          </div>

          {editingPage.blocks.map((block, idx) => {
            const parsedMainVideo =
              block.type === 'video_embed' && block.videoUrl
                ? parseVideoEmbedUrl(block.videoUrl)
                : null;
            const supportsCta =
              block.type === 'hero' ||
              block.type === 'pillars' ||
              block.type === 'cards_grid' ||
              block.type === 'rich_text' ||
              block.type === 'logo_strip' ||
              block.type === 'cta_banner';
            const supportsCardTheme =
              block.type === 'pillars' || block.type === 'cards_grid';
            const supportsColumns =
              block.type === 'pillars' ||
              block.type === 'cards_grid' ||
              block.type === 'gallery' ||
              block.type === 'logo_strip';
            const supportsImageFit = block.type === 'gallery' || block.type === 'cards_grid';

            const currentBgKey = resolveBlockBackgroundKey(block);
            const hasSiteBg = Boolean(settings.siteBackgroundUrl?.trim());
            const transparency = Math.max(
              0,
              Math.min(100, Number(settings.siteBackgroundTransparency ?? 16))
            );
            const alpha = Number(((100 - transparency) / 100).toFixed(2));
            const rawSolidHex =
              currentBgKey === 'site_bg'
                ? '#FAF8F5'
                : backgroundOptions.find((o) => o.key === currentBgKey)?.hex || '#FFFFFF';
            const currentBgHex = hasSiteBg
              ? (() => {
                  const clean = rawSolidHex.replace('#', '');
                  const r = parseInt(clean.slice(0, 2), 16);
                  const g = parseInt(clean.slice(2, 4), 16);
                  const b = parseInt(clean.slice(4, 6), 16);
                  const effectiveAlpha =
                    currentBgKey === 'site_bg' ? Math.min(alpha, 0.45) : alpha;
                  return `rgba(${r}, ${g}, ${b}, ${effectiveAlpha})`;
                })()
              : rawSolidHex;
            const currentAccentKey: BrandAccentKey =
              block.accent === 'cream' ? 'purple' : block.accent || 'purple';
            const currentAccentHex =
              accentOptions.find((o) => o.key === currentAccentKey)?.hex || settings.primaryColor;
            const previewBgIsDark = currentBgKey === 'site_bg' ? false : isDarkHexSimple(rawSolidHex);
            const sameBgAndAccent = (currentBgKey as string) === (currentAccentKey as string);
            const autoPreviewBarHex = sameBgAndAccent
              ? previewBgIsDark
                ? settings.creamColor
                : settings.primaryColor
              : currentAccentHex;
            const autoPreviewKickerHex = previewBgIsDark
              ? !sameBgAndAccent && getRelativeLuminanceSimple(currentAccentHex) > 0.18
                ? currentAccentHex
                : settings.creamColor
              : currentAccentHex;
            const previewTextHex = resolveColorOverrideHex(block.textColorKey, settings);
            const previewBarHex =
              resolveColorOverrideHex(block.barColorKey, settings) || autoPreviewBarHex;
            const previewKickerHex =
              resolveColorOverrideHex(block.kickerColorKey, settings) || autoPreviewKickerHex;
            const previewBtnHex =
              resolveColorOverrideHex(block.buttonColorKey, settings) || currentAccentHex;
            const previewBtnIsDark = isDarkHexSimple(previewBtnHex);
            const hasCustomFineColors = Boolean(
              (block.textColorKey && block.textColorKey !== 'auto') ||
                (block.barColorKey && block.barColorKey !== 'auto') ||
                (block.kickerColorKey && block.kickerColorKey !== 'auto') ||
                (block.buttonColorKey && block.buttonColorKey !== 'auto')
            );
            const isFineColorsOpen = Boolean(expandedFineColors[block.id]);
            const isBlockExpanded = Boolean(expandedBlocks[block.id]);
            const summaryTitle = (block.heading || block.subheading || '').trim();
            const itemCount =
              block.type === 'pillars' ||
              block.type === 'cards_grid' ||
              block.type === 'gallery' ||
              block.type === 'logo_strip'
                ? (block.items || []).length
                : 0;

            return (
              <div
                key={block.id}
                className={`rounded-xl transition-colors ${
                  isBlockExpanded ? 'p-5 space-y-4' : 'px-5 py-3.5'
                } ${
                  block.hidden
                    ? 'bg-stone-50/80 border border-dashed border-stone-300 opacity-85'
                    : 'bg-white border border-stone-200'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 ${
                    isBlockExpanded ? 'border-b border-stone-100 pb-3' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBlocks((prev) => ({
                        ...prev,
                        [block.id]: !prev[block.id],
                      }))
                    }
                    aria-expanded={isBlockExpanded}
                    className="flex flex-wrap items-center gap-2 text-xs text-left min-w-0 flex-1 group py-0.5"
                    title={isBlockExpanded ? 'Recolher bloco' : 'Abrir edição deste bloco'}
                  >
                    <span className="p-1 rounded border border-stone-200 bg-stone-50 text-stone-600 group-hover:bg-stone-100 group-hover:text-stone-900 shrink-0">
                      {isBlockExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className="font-mono-tabular text-stone-400 shrink-0">#{idx + 1}</span>
                    <span className="font-semibold text-stone-900 shrink-0">
                      {BLOCK_TYPE_LABELS[block.type] || block.type}
                    </span>
                    {summaryTitle && (
                      <span className="text-stone-500 truncate max-w-[200px] sm:max-w-[320px]">
                        — {summaryTitle}
                      </span>
                    )}
                    {itemCount > 0 && (
                      <span className="text-[11px] text-stone-400 shrink-0 tabular-nums">
                        ({itemCount} {itemCount === 1 ? 'item' : 'itens'})
                      </span>
                    )}
                    {block.hidden && (
                      <span className="text-[11px] font-medium text-amber-700 shrink-0">
                        · Oculto
                      </span>
                    )}
                  </button>
                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateBlock(idx, { hidden: !block.hidden })}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium transition-colors mr-1 ${
                        block.hidden
                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                      title={
                        block.hidden
                          ? 'Tornar este bloco visível no site'
                          : 'Ocultar este bloco temporariamente sem excluir'
                      }
                    >
                      {block.hidden ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Oculto</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Visível</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, 1)}
                      disabled={idx === editingPage.blocks.length - 1}
                      className="p-1.5 rounded border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateBlock(idx)}
                      disabled={editingPage.blocks.length >= 20}
                      className="p-1.5 rounded border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                      title="Duplicar bloco"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(idx)}
                      className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 ml-1"
                      title="Remover bloco"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isBlockExpanded && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Subtítulo / Kicker
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={block.subheading}
                      onChange={(e) => updateBlock(idx, { subheading: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Título da Seção
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={block.heading}
                      onChange={(e) => updateBlock(idx, { heading: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg"
                    />
                  </div>
                </div>

                {block.type === 'html_embed' ? (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-stone-700">
                        Código HTML ou Embed Externo
                      </label>
                      <span className="text-[11px] text-stone-500">
                        Sanitização ativa · Suporta HTML editorial e iframes confiáveis (YouTube, Vimeo, Google Forms/Maps, Spotify)
                      </span>
                    </div>
                    <textarea
                      rows={7}
                      maxLength={12000}
                      value={block.body}
                      onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      placeholder="<p>Cole aqui seu HTML ou &lt;iframe src=&quot;https://...&quot;&gt;&lt;/iframe&gt;</p>"
                      className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-lg bg-stone-50"
                    />
                  </div>
                ) : (
                  <RichTextEditorField
                    label="Texto / Descrição"
                    rows={3}
                    maxLength={4000}
                    value={block.body}
                    textAlign={block.bodyAlign || 'left'}
                    onTextAlignChange={(align) => updateBlock(idx, { bodyAlign: align })}
                    onChange={(next) => updateBlock(idx, { body: next })}
                  />
                )}

                {(block.type === 'hero' || block.type === 'rich_text') && (
                  <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-700">
                        Imagem da Seção (Opcional — respeita transparência PNG)
                      </span>
                      {block.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, {
                              imageUrl: '',
                              imageCaption: '',
                              imagePosition: undefined,
                              imageSize: undefined,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50"
                        >
                          <X className="w-3 h-3" />
                          Remover imagem
                        </button>
                      )}
                    </div>
                    <ImageUploadField
                      label=""
                      value={block.imageUrl || ''}
                      onChange={(url) => updateBlock(idx, { imageUrl: url })}
                      placeholder="https://... ou envie um PNG transparente / foto para a seção"
                    />
                    {block.type === 'rich_text' && Boolean(block.imageUrl?.trim()) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Posição da Imagem
                          </label>
                          <select
                            value={block.imagePosition || 'right'}
                            onChange={(e) =>
                              updateBlock(idx, {
                                imagePosition: e.target.value as
                                  | 'right'
                                  | 'left'
                                  | 'above'
                                  | 'middle'
                                  | 'below',
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                          >
                            <option value="right">Lateral à direita (padrão)</option>
                            <option value="left">Lateral à esquerda</option>
                            <option value="above">Acima do texto (estilo notícia)</option>
                            <option value="middle">No meio do texto (após 1º parágrafo)</option>
                            <option value="below">Abaixo do texto</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Tamanho da Imagem
                          </label>
                          <select
                            value={block.imageSize || 'auto'}
                            onChange={(e) =>
                              updateBlock(idx, {
                                imageSize: e.target.value as RichTextImageSize,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                          >
                            <option value="auto">Automático (ajusta ao bloco)</option>
                            <option value="sm">Pequeno</option>
                            <option value="md">Médio</option>
                            <option value="original">Tamanho real (original)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Legenda / Crédito da foto (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={240}
                            value={block.imageCaption || ''}
                            onChange={(e) =>
                              updateBlock(idx, { imageCaption: e.target.value })
                            }
                            placeholder="Ex.: Registro da oficina na E.E. ..."
                            className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-stone-500">
                      Se deixar vazio, a seção exibe apenas o texto e botões (sem nenhuma imagem automática). Imagens PNG transparentes aparecem diretamente sobre o fundo da seção; ao clicar na foto no site, ela abre ampliada.
                    </p>
                  </div>
                )}

                {block.type === 'video_embed' && (
                  <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                    <label className="block text-xs font-semibold text-stone-700">
                      Link do Vídeo Principal (YouTube ou Vimeo)
                    </label>
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-stone-500 shrink-0" />
                      <input
                        type="url"
                        maxLength={300}
                        value={block.videoUrl || ''}
                        onChange={(e) => updateBlock(idx, { videoUrl: e.target.value })}
                        placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/..."
                        className="flex-1 px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white"
                      />
                    </div>
                    {block.videoUrl && (
                      <p
                        className={`text-[11px] font-medium ${
                          parsedMainVideo ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {parsedMainVideo
                          ? `Link ${parsedMainVideo.provider === 'youtube' ? 'YouTube' : 'Vimeo'} reconhecido (${parsedMainVideo.id})`
                          : 'Link não reconhecido. Cole uma URL completa de YouTube ou Vimeo.'}
                      </p>
                    )}
                  </div>
                )}

                {/* Two explicit, separate color controls + live preview */}
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-2">
                        1. Cor de Fundo da Seção
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {backgroundOptions.map((opt) => {
                          const selected = currentBgKey === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => updateBlock(idx, { background: opt.key })}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                selected
                                  ? 'border-stone-900 bg-stone-900 text-white'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-stone-300 shrink-0"
                                style={
                                  opt.key === 'site_bg' && settings.siteBackgroundUrl?.trim()
                                    ? {
                                        backgroundImage: `url("${encodeURI(settings.siteBackgroundUrl.trim()).replace(/"/g, '%22')}")`,
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                      }
                                    : { backgroundColor: opt.hex }
                                }
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-2">
                        2. Cor de Destaque (Botões, Barra e Subtítulo)
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {accentOptions.map((opt) => {
                          const selected = currentAccentKey === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => updateBlock(idx, { accent: opt.key })}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                selected
                                  ? 'border-stone-900 bg-stone-900 text-white'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-stone-300 shrink-0"
                                style={{ backgroundColor: opt.hex }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      {sameBgAndAccent && (
                        <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                          Fundo e Destaque estão ambos com a mesma cor — barra e subtítulo usam{' '}
                          {previewBgIsDark ? 'Superfície' : 'Primária'} automaticamente para manter o contraste. Clique em outra cor da paleta acima para destacar.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Optional Fine Color Override Controls */}
                  <div className="pt-1 border-t border-stone-200/80 space-y-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFineColors((prev) => ({
                          ...prev,
                          [block.id]: !prev[block.id],
                        }))
                      }
                      className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 hover:text-stone-950 transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500" />
                      <span>
                        Ajuste fino de cores (Texto, Subtítulo, Barra e Botão)
                      </span>
                      <span className="text-[11px] text-stone-500">
                        · {hasCustomFineColors ? 'Personalizado' : 'Automático'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-stone-500 transition-transform ${
                          isFineColorsOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isFineColorsOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-stone-200 rounded-lg p-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Cor do Título e Texto
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                              style={{
                                backgroundColor:
                                  previewTextHex || (previewBgIsDark ? '#FFFFFF' : '#1C1917'),
                              }}
                              aria-hidden="true"
                            />
                            <select
                              value={block.textColorKey || 'auto'}
                              onChange={(e) =>
                                updateBlock(idx, {
                                  textColorKey: e.target.value as ColorOverrideKey,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                            >
                              {colorOverrideOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Cor da Barrinha
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                              style={{ backgroundColor: previewBarHex }}
                              aria-hidden="true"
                            />
                            <select
                              value={block.barColorKey || 'auto'}
                              onChange={(e) =>
                                updateBlock(idx, {
                                  barColorKey: e.target.value as ColorOverrideKey,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                            >
                              {colorOverrideOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Cor do Subtítulo
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                              style={{ backgroundColor: previewKickerHex }}
                              aria-hidden="true"
                            />
                            <select
                              value={block.kickerColorKey || 'auto'}
                              onChange={(e) =>
                                updateBlock(idx, {
                                  kickerColorKey: e.target.value as ColorOverrideKey,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                            >
                              {colorOverrideOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Cor do Botão
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                              style={{ backgroundColor: previewBtnHex }}
                              aria-hidden="true"
                            />
                            <select
                              value={block.buttonColorKey || 'auto'}
                              onChange={(e) =>
                                updateBlock(idx, {
                                  buttonColorKey: e.target.value as ColorOverrideKey,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                            >
                              {colorOverrideOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mini Live Visual Preview of Background + Button/Details */}
                  <div
                    className="rounded-lg border border-stone-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-cover bg-center"
                    style={
                      hasSiteBg
                        ? {
                            backgroundImage: `linear-gradient(${currentBgHex}, ${currentBgHex}), url("${encodeURI(settings.siteBackgroundUrl!.trim()).replace(/"/g, '%22')}")`,
                          }
                        : { backgroundColor: currentBgHex }
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-1.5 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: previewBarHex }}
                      />
                      <div className="min-w-0">
                        <p
                          className="text-[11px] font-semibold uppercase tracking-wider truncate"
                          style={{ color: previewKickerHex }}
                        >
                          {block.subheading || 'Prévia da combinação'}
                        </p>
                        <p
                          className={`text-xs font-semibold truncate ${
                            previewBgIsDark ? 'text-white' : 'text-stone-900'
                          }`}
                          style={previewTextHex ? { color: previewTextHex } : undefined}
                        >
                          {block.heading || 'Título da seção'}
                        </p>
                      </div>
                    </div>
                    <span
                      className="px-3 py-1 text-[11px] font-semibold rounded-md shrink-0 border border-black/15"
                      style={{
                        backgroundColor: previewBtnHex,
                        color: previewBtnIsDark ? '#FFFFFF' : '#1C1917',
                      }}
                    >
                      {block.ctaLabel || 'Botão / Destaque'}
                    </span>
                  </div>
                </div>

                {supportsCta && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-stone-600 mb-1">
                        Texto do Botão da Seção (opcional)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={block.ctaLabel}
                        onChange={(e) => updateBlock(idx, { ctaLabel: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-600 mb-1">
                        Destino do Botão da Seção (slug ou URL)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={block.ctaUrl}
                        onChange={(e) => updateBlock(idx, { ctaUrl: e.target.value })}
                        className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {(block.type === 'pillars' ||
                  block.type === 'gallery' ||
                  block.type === 'logo_strip' ||
                  block.type === 'cards_grid' ||
                  block.type === 'video_embed') && (
                  <div className="border-t border-stone-100 pt-4 space-y-4">
                    {(supportsCardTheme || supportsColumns || supportsImageFit) && (() => {
                      const cardBgKey = block.cardBackground || 'white';
                      const cardSolidHex =
                        cardBackgroundOptions.find((o) => o.key === cardBgKey)?.hex || '#FFFFFF';
                      const cardTransp = Math.max(
                        0,
                        Math.min(100, Number(block.cardTransparency ?? 0))
                      );
                      const cardAlpha = Number(((100 - cardTransp) / 100).toFixed(2));
                      const cleanHex = cardSolidHex.replace('#', '');
                      const cr = parseInt(cleanHex.slice(0, 2), 16);
                      const cg = parseInt(cleanHex.slice(2, 4), 16);
                      const cb = parseInt(cleanHex.slice(4, 6), 16);
                      const cardPreviewBg =
                        cardTransp > 0 ? `rgba(${cr}, ${cg}, ${cb}, ${cardAlpha})` : cardSolidHex;
                      const cardPreviewIsDark =
                        cardTransp >= 55 ? previewBgIsDark : isDarkHexSimple(cardSolidHex);
                      const effectiveColumns =
                        block.columns ||
                        (block.type === 'pillars'
                          ? block.items.length === 3
                            ? 3
                            : 4
                          : block.type === 'logo_strip'
                            ? 4
                            : 3);

                      return (
                        <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-stone-800">
                              {block.type === 'logo_strip'
                                ? 'Disposição e Tamanho das Logos'
                                : 'Aparência e Disposição da Grade'}
                            </span>
                            {supportsCardTheme && (
                              <span className="text-[11px] text-stone-500">
                                Ajuste a cor e a transparência dos cartões aqui ao lado da lista
                              </span>
                            )}
                          </div>

                          {supportsCardTheme && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                              <div className="lg:col-span-8 space-y-1.5">
                                <label className="block text-xs font-medium text-stone-700">
                                  {block.type === 'logo_strip'
                                    ? 'Fundo dos Espaços de Logo (padrão: Branco)'
                                    : 'Cor dos Cartões (padrão: Branco)'}
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {cardBackgroundOptions.map((opt) => {
                                    const selected = cardBgKey === opt.key;
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => updateBlock(idx, { cardBackground: opt.key })}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                          selected
                                            ? 'border-stone-900 bg-stone-900 text-white'
                                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                                        }`}
                                      >
                                        <span
                                          className="w-3.5 h-3.5 rounded-full border border-stone-300 shrink-0"
                                          style={{ backgroundColor: opt.hex }}
                                        />
                                        <span>{opt.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="lg:col-span-4 space-y-1.5">
                                <label className="block text-xs font-medium text-stone-700">
                                  Transparência dos Cartões (%)
                                </label>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={cardTransp}
                                    onKeyDown={(e) => {
                                      if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
                                        e.preventDefault();
                                      }
                                    }}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/\D/g, '');
                                      const clamped =
                                        digits === ''
                                          ? 0
                                          : Math.min(100, Math.max(0, parseInt(digits, 10)));
                                      updateBlock(idx, { cardTransparency: clamped });
                                    }}
                                    className="w-24 px-3 py-1.5 text-sm font-mono-tabular text-center border border-stone-300 rounded-lg bg-white"
                                  />
                                  <span className="text-xs font-medium text-stone-600">
                                    % (0 = sólido)
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
                            {supportsColumns && (
                              <div>
                                <label className="block text-xs font-medium text-stone-600 mb-1">
                                  {block.type === 'logo_strip'
                                    ? 'Logos por Linha (Colunas)'
                                    : 'Colunas na Grade'}
                                </label>
                                <select
                                  value={effectiveColumns}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      columns: Number(e.target.value) as 2 | 3 | 4 | 5 | 6,
                                    })
                                  }
                                  className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white"
                                >
                                  <option value={2}>2 Colunas</option>
                                  <option value={3}>3 Colunas</option>
                                  <option value={4}>4 Colunas</option>
                                  <option value={5}>5 Colunas</option>
                                  <option value={6}>6 Colunas</option>
                                </select>
                              </div>
                            )}

                            {block.type === 'logo_strip' && (
                              <div>
                                <label className="block text-xs font-medium text-stone-600 mb-1">
                                  Tamanho das Logos
                                </label>
                                <select
                                  value={block.logoSize || 'md'}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      logoSize: e.target.value as 'sm' | 'md' | 'lg' | 'xl',
                                    })
                                  }
                                  className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white"
                                >
                                  <option value="sm">Pequeno</option>
                                  <option value="md">Médio (Padrão)</option>
                                  <option value="lg">Grande</option>
                                  <option value="xl">Extra Grande</option>
                                </select>
                              </div>
                            )}

                            {supportsImageFit && (
                              <div>
                                <label className="block text-xs font-medium text-stone-600 mb-1">
                                  Enquadramento das Imagens
                                </label>
                                <select
                                  value={block.imageFit || 'cover'}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      imageFit: e.target.value as 'cover' | 'contain',
                                    })
                                  }
                                  className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white"
                                >
                                  <option value="cover">Preencher cartão (Foto)</option>
                                  <option value="contain">Mostrar inteira (Logo/Arte)</option>
                                </select>
                              </div>
                            )}

                            {supportsCardTheme && (
                              <div
                                className="rounded-lg border border-stone-200 p-2.5 bg-cover bg-center"
                                style={
                                  hasSiteBg
                                    ? {
                                        backgroundImage: `linear-gradient(${currentBgHex}, ${currentBgHex}), url("${encodeURI(settings.siteBackgroundUrl!.trim()).replace(/"/g, '%22')}")`,
                                      }
                                    : { backgroundColor: currentBgHex }
                                }
                              >
                                <div
                                  className="rounded-md px-3 py-2 border border-black/10 backdrop-blur-xs space-y-1"
                                  style={{ backgroundColor: cardPreviewBg }}
                                >
                                  <span
                                    className="block w-7 h-1 rounded-full"
                                    style={{
                                      backgroundColor:
                                        (cardBgKey as string) === (currentAccentKey as string)
                                          ? cardPreviewIsDark
                                            ? settings.creamColor
                                            : settings.primaryColor
                                          : currentAccentHex,
                                    }}
                                  />
                                  <p
                                    className={`text-[11px] font-semibold truncate ${
                                      cardPreviewIsDark ? 'text-white' : 'text-stone-900'
                                    }`}
                                  >
                                    Prévia do cartão ({cardTransp}% transp.)
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {(() => {
                      const maxItems = block.type === 'logo_strip' ? 24 : 18;
                      return (
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-stone-700">
                            {block.type === 'gallery'
                              ? `Fotos da Galeria (${block.items.length}/${maxItems})`
                              : block.type === 'logo_strip'
                                ? `Logos & Parceiros (${block.items.length}/${maxItems})`
                                : block.type === 'video_embed'
                                  ? `Vídeos Adicionais em Grade (${block.items.length}/${maxItems})`
                                  : `Cartões / Itens (${block.items.length}/${maxItems})`}
                          </span>
                          <button
                            type="button"
                            disabled={block.items.length >= maxItems}
                            onClick={() => addSubItem(idx)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A1D51] hover:underline disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {block.type === 'gallery'
                              ? 'Adicionar Foto'
                              : block.type === 'logo_strip'
                                ? 'Adicionar Logo'
                                : block.type === 'video_embed'
                                  ? 'Adicionar Vídeo'
                                  : 'Adicionar Cartão'}
                          </button>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {block.items.map((sub, subIdx) => {
                        const parsedSubVideo =
                          block.type === 'video_embed' && sub.linkUrl
                            ? parseVideoEmbedUrl(sub.linkUrl)
                            : null;

                        if (block.type === 'gallery') {
                          return (
                            <div
                              key={subIdx}
                              className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-stone-700">
                                  Foto #{subIdx + 1}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={subIdx === 0}
                                    onClick={() => moveSubItem(idx, subIdx, -1)}
                                    className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                    title="Mover foto para antes"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={subIdx === block.items.length - 1}
                                    onClick={() => moveSubItem(idx, subIdx, 1)}
                                    className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                    title="Mover foto para depois"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeSubItem(idx, subIdx)}
                                    className="p-1 text-rose-700 hover:bg-rose-100 rounded"
                                    title="Remover foto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <ImageUploadField
                                label=""
                                value={sub.imageUrl}
                                onChange={(url) =>
                                  updateSubItem(idx, subIdx, { imageUrl: url })
                                }
                                placeholder="URL da foto ou envie um arquivo"
                              />

                              <input
                                type="text"
                                maxLength={240}
                                placeholder="Legenda da foto (opcional)"
                                value={sub.description || sub.title}
                                onChange={(e) =>
                                  updateSubItem(idx, subIdx, {
                                    description: e.target.value,
                                    title: '',
                                    meta: '',
                                  })
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                              />
                            </div>
                          );
                        }

                        if (block.type === 'logo_strip') {
                          return (
                            <div
                              key={subIdx}
                              className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-stone-700">
                                  Logo #{subIdx + 1}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={subIdx === 0}
                                    onClick={() => moveSubItem(idx, subIdx, -1)}
                                    className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                    title="Mover logo para antes"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={subIdx === block.items.length - 1}
                                    onClick={() => moveSubItem(idx, subIdx, 1)}
                                    className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                    title="Mover logo para depois"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeSubItem(idx, subIdx)}
                                    className="p-1 text-rose-700 hover:bg-rose-100 rounded"
                                    title="Remover logo"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <ImageUploadField
                                label=""
                                value={sub.imageUrl}
                                onChange={(url) =>
                                  updateSubItem(idx, subIdx, { imageUrl: url })
                                }
                                placeholder="URL da logo ou envie um PNG/JPG"
                              />

                              <input
                                type="text"
                                maxLength={120}
                                placeholder="Nome da instituição / parceiro (texto alternativo)"
                                value={sub.title}
                                onChange={(e) =>
                                  updateSubItem(idx, subIdx, { title: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs font-medium border border-stone-300 rounded bg-white"
                              />

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  maxLength={80}
                                  placeholder="Categoria (ex.: Realização, Apoio)"
                                  value={sub.meta}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { meta: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  maxLength={120}
                                  placeholder="Legenda curta abaixo (opcional)"
                                  value={sub.description}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { description: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                              </div>

                              <input
                                type="text"
                                maxLength={300}
                                placeholder="Site ou página de destino (opcional: https://... ou slug)"
                                value={sub.linkUrl || ''}
                                onChange={(e) =>
                                  updateSubItem(idx, subIdx, { linkUrl: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                              />
                            </div>
                          );
                        }

                        return (
                          <div
                            key={subIdx}
                            className="p-3.5 bg-stone-50 border border-stone-200 rounded-lg space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                placeholder="Título"
                                value={sub.title}
                                onChange={(e) =>
                                  updateSubItem(idx, subIdx, { title: e.target.value })
                                }
                                className="flex-1 px-2.5 py-1.5 text-xs font-medium border border-stone-300 rounded bg-white"
                              />
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={subIdx === 0}
                                  onClick={() => moveSubItem(idx, subIdx, -1)}
                                  className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                  title="Mover item para antes"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={subIdx === block.items.length - 1}
                                  onClick={() => moveSubItem(idx, subIdx, 1)}
                                  className="p-1 text-stone-600 hover:bg-stone-200/70 rounded disabled:opacity-30"
                                  title="Mover item para depois"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSubItem(idx, subIdx)}
                                  className="p-1 text-rose-700 hover:bg-rose-100 rounded"
                                  title="Remover item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {block.type === 'cards_grid' && (
                              <input
                                type="text"
                                placeholder="Categoria / Data (ex.: Arte · Março 2026)"
                                value={sub.meta}
                                onChange={(e) => updateSubItem(idx, subIdx, { meta: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                              />
                            )}

                            <RichTextEditorField
                              rows={2}
                              maxLength={400}
                              showLegend={false}
                              placeholder="Resumo exibido no cartão (aceita **negrito**, *itálico*)"
                              value={sub.description}
                              textAlign={sub.descriptionAlign || 'left'}
                              onTextAlignChange={(align) =>
                                updateSubItem(idx, subIdx, { descriptionAlign: align })
                              }
                              onChange={(next) =>
                                updateSubItem(idx, subIdx, { description: next })
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                            />

                            {block.type === 'video_embed' && (
                              <div className="space-y-1">
                                <input
                                  type="url"
                                  placeholder="Link do vídeo (YouTube ou Vimeo)"
                                  value={sub.linkUrl || ''}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { linkUrl: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                                {sub.linkUrl && (
                                  <p
                                    className={`text-[11px] font-medium ${
                                      parsedSubVideo ? 'text-emerald-700' : 'text-amber-700'
                                    }`}
                                  >
                                    {parsedSubVideo
                                      ? `Link ${parsedSubVideo.provider === 'youtube' ? 'YouTube' : 'Vimeo'} reconhecido`
                                      : 'URL de vídeo não reconhecida.'}
                                  </p>
                                )}
                              </div>
                            )}

                            {block.type === 'cards_grid' && (
                              <RichTextEditorField
                                rows={3}
                                maxLength={4000}
                                placeholder="Texto completo ao abrir o cartão em modal (opcional)"
                                value={sub.fullText || ''}
                                textAlign={sub.fullTextAlign || 'left'}
                                onTextAlignChange={(align) =>
                                  updateSubItem(idx, subIdx, { fullTextAlign: align })
                                }
                                onChange={(next) =>
                                  updateSubItem(idx, subIdx, { fullText: next })
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                              />
                            )}

                            {(block.type === 'pillars' || block.type === 'cards_grid') && (() => {
                              const modeKey = `${block.id}-${subIdx}`;
                              const rawLink = (sub.linkUrl || '').trim();
                              const inferredMode: 'none' | 'page' | 'external' = rawLink
                                ? /^https?:\/\//i.test(rawLink)
                                  ? 'external'
                                  : 'page'
                                : 'none';
                              const actionMode = itemActionModes[modeKey] ?? inferredMode;

                              return (
                                <div className="p-2.5 bg-white border border-stone-200 rounded-lg space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-stone-700">
                                      Botão de ação (opcional)
                                    </span>
                                    <select
                                      value={actionMode}
                                      onChange={(e) => {
                                        const nextMode = e.target.value as
                                          | 'none'
                                          | 'page'
                                          | 'external';
                                        setItemActionModes((prev) => ({
                                          ...prev,
                                          [modeKey]: nextMode,
                                        }));
                                        if (nextMode === 'none') {
                                          updateSubItem(idx, subIdx, {
                                            linkUrl: '',
                                            linkLabel: '',
                                          });
                                        } else if (nextMode === 'page') {
                                          const defaultSlug =
                                            availablePages[0]?.slug || 'home';
                                          const keepSlug =
                                            rawLink && !/^https?:\/\//i.test(rawLink)
                                              ? rawLink
                                              : defaultSlug;
                                          updateSubItem(idx, subIdx, {
                                            linkUrl: keepSlug,
                                            linkLabel: sub.linkLabel || 'Saiba mais',
                                          });
                                        } else {
                                          const keepExternal = /^https?:\/\//i.test(rawLink)
                                            ? rawLink
                                            : '';
                                          updateSubItem(idx, subIdx, {
                                            linkUrl: keepExternal,
                                            linkLabel: sub.linkLabel || 'Acessar',
                                          });
                                        }
                                      }}
                                      className="px-2 py-1 text-[11px] border border-stone-300 rounded bg-white"
                                    >
                                      <option value="none">Sem botão</option>
                                      <option value="page">Página do site</option>
                                      <option value="external">Link externo</option>
                                    </select>
                                  </div>

                                  {actionMode !== 'none' && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <input
                                        type="text"
                                        maxLength={60}
                                        placeholder="Texto do botão (ex.: Saiba mais)"
                                        value={sub.linkLabel || ''}
                                        onChange={(e) =>
                                          updateSubItem(idx, subIdx, {
                                            linkLabel: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                      />
                                      {actionMode === 'page' ? (
                                        <select
                                          value={
                                            availablePages.some((p) => p.slug === sub.linkUrl)
                                              ? sub.linkUrl
                                              : ''
                                          }
                                          onChange={(e) =>
                                            updateSubItem(idx, subIdx, {
                                              linkUrl: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                        >
                                          {!availablePages.some((p) => p.slug === sub.linkUrl) &&
                                            sub.linkUrl && (
                                              <option value={sub.linkUrl}>
                                                /{sub.linkUrl} (slug personalizado)
                                              </option>
                                            )}
                                          {availablePages.map((p) => (
                                            <option key={p.id} value={p.slug}>
                                              {p.title} (/{p.slug})
                                            </option>
                                          ))}
                                        </select>
                                      ) : (
                                        <input
                                          type="text"
                                          maxLength={300}
                                          placeholder="https://..., mailto:..., tel:... ou #ancora"
                                          value={sub.linkUrl || ''}
                                          onChange={(e) =>
                                            updateSubItem(idx, subIdx, {
                                              linkUrl: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                        />
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {block.type === 'cards_grid' && (
                              <ImageUploadField
                                label=""
                                value={sub.imageUrl}
                                onChange={(url) =>
                                  updateSubItem(idx, subIdx, { imageUrl: url })
                                }
                                placeholder="URL da imagem ou envie um arquivo"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                  </>
                )}
              </div>
            );
          })}
        </div>
          </>
        )}
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">Páginas & Blocos Modulares</h2>
          <p className="text-xs text-stone-500">
            Crie páginas dinâmicas por slug e monte seções de texto, cartões, galerias, vídeos e HTML.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewPage}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Página
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {pages.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
          <FileText className="w-8 h-8 text-stone-300 mx-auto" />
          <p className="text-sm text-stone-600">
            Nenhuma página cadastrada no banco de dados ainda. Crie a primeira página ou carregue a estrutura padrão na Visão Geral.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                  <th className="py-3 px-4">Título</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Blocos</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {pages.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-4 font-medium text-stone-900">{p.title}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-stone-600">/{p.slug}</td>
                    <td className="py-3 px-4 tabular-nums text-xs text-stone-600">
                      {p.blocks?.length || 0} blocos
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={`font-medium ${
                          p.status === 'published' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {p.status === 'published' ? 'Publicado' : 'Rascunho'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPreviewSlug(p.slug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 border border-stone-200 rounded hover:bg-stone-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditPage(p)}
                        className="px-2.5 py-1 text-xs font-medium text-[#4A1D51] border border-[#4A1D51]/30 rounded hover:bg-[#4A1D51]/5"
                      >
                        Editar Blocos
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicatePage(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 border border-stone-200 rounded hover:bg-stone-100"
                        title="Criar uma nova página copiando esta"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplicar
                      </button>
                      {confirmDeleteId === p.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 rounded"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-stone-600 border border-stone-200 rounded"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="px-2.5 py-1 text-xs font-medium text-rose-700 border border-rose-200 rounded hover:bg-rose-50"
                        >
                          Excluir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
