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
  Image as ImageIcon,
  Monitor,
  Plus,
  Save,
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
  RichTextImagePosition,
  RichTextImageSize,
  RichTextVideoSize,
  SelectedCardDetail,
  SiteSettings,
  sanitizeSlug,
} from '../../types/cms';
import { isSupabaseConfigured } from '../../supabase';
import { parseVideoEmbedUrl } from '../../utils/mediaAndSanitize';
import {
  getAccentOptions,
  getBackgroundOptions,
  getBlockTheme,
  getCardTheme,
  getColorOverrideOptions,
  getContrastText,
  resolveOverrideHex,
} from '../../utils/themeResolver';
import { CardDetailModal } from '../CardDetailModal';
import { PageBlockRenderer } from '../PageBlockRenderer';
import { ColorFineTuneField, FineTuneColorSlot } from './ColorFineTuneField';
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
  const [previewCard, setPreviewCard] = useState<SelectedCardDetail | null>(null);
  const [previewLinkNotice, setPreviewLinkNotice] = useState<string | null>(null);
  const [itemActionModes, setItemActionModes] = useState<
    Record<string, 'none' | 'page' | 'external'>
  >({});
  const [expandedFineColors, setExpandedFineColors] = useState<Record<string, boolean>>({});
  const [expandedCardFineColors, setExpandedCardFineColors] = useState<Record<string, boolean>>({});
  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({});
  const [richTextMediaTabs, setRichTextMediaTabs] = useState<Record<string, 'image' | 'video'>>({});
  const [copyHint, setCopyHint] = useState<string | null>(null);

  const backgroundOptions = useMemo(() => getBackgroundOptions(settings), [settings]);
  const accentOptions = useMemo(() => getAccentOptions(settings), [settings]);
  const colorOverrideOptions = useMemo(() => getColorOverrideOptions(settings), [settings]);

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
    setExpandedCardFineColors({});
    setExpandedBlocks({ [starterBlock.id]: true });
    setRichTextMediaTabs({});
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
    setExpandedCardFineColors({});
    setExpandedBlocks({});
    setRichTextMediaTabs({});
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
    setExpandedCardFineColors({});
    setExpandedBlocks({});
    setRichTextMediaTabs({});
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
              selection={previewCard}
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
              (block.type === 'video_embed' || block.type === 'rich_text') && block.videoUrl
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
            const blockTheme = getBlockTheme(block, settings);
            const currentBgHex = blockTheme.bgHex;
            const currentAccentKey: BrandAccentKey =
              block.accent === 'cream' ? 'purple' : block.accent || 'purple';
            const previewBgIsDark = blockTheme.isDarkBg;
            const sameBgAndAccent = (currentBgKey as string) === (currentAccentKey as string);
            const previewTextHex = resolveOverrideHex(block.textColorKey, settings);
            const previewBarHex = blockTheme.barColor;
            const previewKickerHex = blockTheme.kickerColor;
            const previewBtnHex = blockTheme.buttonBg;
            const previewBtnText = getContrastText(previewBtnHex);
            const isFineColorsOpen = Boolean(expandedFineColors[block.id]);
            const isCardFineColorsOpen = Boolean(expandedCardFineColors[block.id]);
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

                {block.type === 'hero' && (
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
                    <p className="text-[11px] text-stone-500">
                      Se deixar vazio, a seção exibe apenas o texto e botões (sem nenhuma imagem automática). Imagens PNG transparentes aparecem diretamente sobre o fundo da seção.
                    </p>
                  </div>
                )}

                {block.type === 'rich_text' && (() => {
                  const hasImage = Boolean(block.imageUrl?.trim());
                  const hasVideo = Boolean(block.videoUrl?.trim());
                  const activeMediaTab =
                    richTextMediaTabs[block.id] ?? (!hasImage && hasVideo ? 'video' : 'image');

                  return (
                    <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
                        <span className="text-xs font-semibold text-stone-700">
                          Mídia da Seção (Opcional — Foto e/ou Vídeo independentes)
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-stone-200 bg-white p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setRichTextMediaTabs((prev) => ({ ...prev, [block.id]: 'image' }))
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                              activeMediaTab === 'image'
                                ? 'bg-stone-900 text-white'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Foto / Imagem</span>
                            {hasImage && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                                title="Foto configurada"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRichTextMediaTabs((prev) => ({ ...prev, [block.id]: 'video' }))
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                              activeMediaTab === 'video'
                                ? 'bg-stone-900 text-white'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Vídeo (YouTube / Vimeo)</span>
                            {hasVideo && (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  parsedMainVideo ? 'bg-emerald-400' : 'bg-amber-400'
                                }`}
                                title={parsedMainVideo ? 'Vídeo válido configurado' : 'Link pendente'}
                              />
                            )}
                          </button>
                        </div>
                      </div>

                      {activeMediaTab === 'image' ? (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-stone-600">
                              Imagem / Foto da Seção (respeita transparência PNG)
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
                          {hasImage && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                              <div>
                                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                                  Posição da Foto
                                </label>
                                <select
                                  value={block.imagePosition || 'right'}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      imagePosition: e.target.value as RichTextImagePosition,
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
                                  Tamanho da Foto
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
                                  <option value="lg">Grande</option>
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
                            Se deixar vazio, nenhuma foto é exibida. Imagens PNG transparentes aparecem diretamente sobre o fundo da seção; ao clicar na foto no site, ela abre ampliada.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-stone-600">
                              Link do Vídeo (YouTube ou Vimeo — moldura responsiva 16:9)
                            </span>
                            {block.videoUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(idx, {
                                    videoUrl: '',
                                    videoCaption: '',
                                    videoPosition: undefined,
                                    videoSize: undefined,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50"
                              >
                                <X className="w-3 h-3" />
                                Remover vídeo
                              </button>
                            )}
                          </div>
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
                          {hasVideo && (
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
                          {hasVideo && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                              <div>
                                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                                  Posição do Vídeo
                                </label>
                                <select
                                  value={block.videoPosition || 'right'}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      videoPosition: e.target.value as RichTextImagePosition,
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
                                  Tamanho do Vídeo
                                </label>
                                <select
                                  value={block.videoSize || 'auto'}
                                  onChange={(e) =>
                                    updateBlock(idx, {
                                      videoSize: e.target.value as RichTextVideoSize,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                                >
                                  <option value="auto">Automático (ajusta ao bloco)</option>
                                  <option value="sm">Pequeno</option>
                                  <option value="md">Médio</option>
                                  <option value="lg">Grande</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                                  Legenda / Crédito do vídeo (opcional)
                                </label>
                                <input
                                  type="text"
                                  maxLength={240}
                                  value={block.videoCaption || ''}
                                  onChange={(e) =>
                                    updateBlock(idx, { videoCaption: e.target.value })
                                  }
                                  placeholder="Ex.: Assista ao resumo da atividade"
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-md bg-white"
                                />
                              </div>
                            </div>
                          )}
                          <p className="text-[11px] text-stone-500">
                            Você pode configurar foto e vídeo simultaneamente neste bloco — cada um aparece na posição, tamanho e legenda escolhidos na sua respectiva aba.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}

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

                  <ColorFineTuneField
                    title="Ajuste fino de cores (Texto, Subtítulo, Barra e Botão)"
                    isOpen={isFineColorsOpen}
                    onToggle={() =>
                      setExpandedFineColors((prev) => ({
                        ...prev,
                        [block.id]: !prev[block.id],
                      }))
                    }
                    options={colorOverrideOptions}
                    slots={[
                      {
                        id: 'text',
                        label: 'Cor do Título e Texto',
                        value: block.textColorKey,
                        previewHex: previewTextHex || (previewBgIsDark ? '#FFFFFF' : '#1C1917'),
                        onChange: (next) => updateBlock(idx, { textColorKey: next }),
                      },
                      {
                        id: 'bar',
                        label: 'Cor da Barrinha',
                        value: block.barColorKey,
                        previewHex: previewBarHex,
                        onChange: (next) => updateBlock(idx, { barColorKey: next }),
                      },
                      {
                        id: 'kicker',
                        label: 'Cor do Subtítulo',
                        value: block.kickerColorKey,
                        previewHex: previewKickerHex,
                        onChange: (next) => updateBlock(idx, { kickerColorKey: next }),
                      },
                      {
                        id: 'button',
                        label: 'Cor do Botão',
                        value: block.buttonColorKey,
                        previewHex: previewBtnHex,
                        onChange: (next) => updateBlock(idx, { buttonColorKey: next }),
                      },
                    ]}
                  />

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
                    {block.type === 'pillars' ||
                    block.type === 'cards_grid' ||
                    block.type === 'logo_strip' ? (
                      <span
                        className="text-xs font-semibold shrink-0 underline underline-offset-4"
                        style={{ color: blockTheme.inlineButtonColor }}
                      >
                        {block.ctaLabel || 'Botão da seção →'}
                      </span>
                    ) : (
                      <span
                        className="px-3 py-1 text-[11px] font-semibold rounded-md shrink-0 border border-black/15"
                        style={{
                          backgroundColor: previewBtnHex,
                          color: previewBtnText,
                        }}
                      >
                        {block.ctaLabel || 'Botão / Destaque'}
                      </span>
                    )}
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
                      const cardTheme = getCardTheme(
                        block,
                        settings,
                        blockTheme.effectiveIsDarkTextBase
                      );
                      const cardBgKey = cardTheme.cardBgKey;
                      const cardTransp = cardTheme.cardTransparency;
                      const cardPreviewBg = cardTheme.bgHex;
                      const cardPreviewIsDark = cardTheme.isDark;
                      const effectiveColumns =
                        block.columns ||
                        (block.type === 'pillars'
                          ? block.items.length === 3
                            ? 3
                            : 4
                          : block.type === 'logo_strip'
                            ? 4
                            : 3);

                      const cardFineSlots: FineTuneColorSlot[] = [
                        {
                          id: 'card-text',
                          label: 'Cor do Título e Texto',
                          value: block.cardTextColorKey,
                          previewHex:
                            resolveOverrideHex(block.cardTextColorKey, settings) ||
                            (cardPreviewIsDark ? '#FFFFFF' : '#1C1917'),
                          onChange: (next) => updateBlock(idx, { cardTextColorKey: next }),
                        },
                        ...(block.type === 'pillars'
                          ? [
                              {
                                id: 'card-bar',
                                label: 'Cor da Barrinha',
                                value: block.cardBarColorKey,
                                previewHex: cardTheme.getBarColor(0),
                                onChange: (next: ColorOverrideKey) =>
                                  updateBlock(idx, { cardBarColorKey: next }),
                              },
                            ]
                          : [
                              {
                                id: 'card-meta',
                                label: 'Cor do Subtítulo',
                                value: block.cardMetaColorKey,
                                previewHex:
                                  resolveOverrideHex(block.cardMetaColorKey, settings) ||
                                  (cardPreviewIsDark ? '#E7E5E4' : '#78716C'),
                                onChange: (next: ColorOverrideKey) =>
                                  updateBlock(idx, { cardMetaColorKey: next }),
                              },
                            ]),
                        {
                          id: 'card-button',
                          label: 'Cor do Botão / Ação',
                          value: block.cardButtonColorKey,
                          previewHex:
                            block.cardActionStyle === 'button'
                              ? cardTheme.buttonBg
                              : cardTheme.actionColor,
                          onChange: (next) => updateBlock(idx, { cardButtonColorKey: next }),
                        },
                      ];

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
                                Ajuste a cor, destaque e ajuste fino dos cartões abaixo
                              </span>
                            )}
                          </div>

                          {supportsCardTheme && (
                            <>
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                                <div className="lg:col-span-8 space-y-1.5">
                                  <label className="block text-xs font-medium text-stone-700">
                                    Cor dos Cartões (padrão: Branco)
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

                              <div className="space-y-1.5">
                                <label className="block text-xs font-medium text-stone-700">
                                  Cor de Destaque dos Cartões
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => updateBlock(idx, { cardAccent: undefined })}
                                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                      !block.cardAccent
                                        ? 'border-stone-900 bg-stone-900 text-white'
                                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                                    }`}
                                  >
                                    Seguir Bloco
                                  </button>
                                  {accentOptions.map((opt) => {
                                    const selected = block.cardAccent === opt.key;
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => updateBlock(idx, { cardAccent: opt.key })}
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

                              <div className="space-y-1.5">
                                <label className="block text-xs font-medium text-stone-700">
                                  Estilo da Ação nos Cartões
                                </label>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(
                                    [
                                      { key: 'link', label: 'Link discreto com seta' },
                                      { key: 'button', label: 'Botão preenchido (estilo CTA)' },
                                    ] as const
                                  ).map((opt) => {
                                    const currentStyle = block.cardActionStyle || 'link';
                                    const selected = currentStyle === opt.key;
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() =>
                                          updateBlock(idx, {
                                            cardActionStyle: opt.key === 'link' ? undefined : opt.key,
                                          })
                                        }
                                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                          selected
                                            ? 'border-stone-900 bg-stone-900 text-white'
                                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <ColorFineTuneField
                                title={
                                  block.type === 'pillars'
                                    ? 'Ajuste fino de cores dos Cartões (Texto, Barra e Botão)'
                                    : 'Ajuste fino de cores dos Cartões (Texto, Subtítulo e Botão)'
                                }
                                isOpen={isCardFineColorsOpen}
                                onToggle={() =>
                                  setExpandedCardFineColors((prev) => ({
                                    ...prev,
                                    [block.id]: !prev[block.id],
                                  }))
                                }
                                options={colorOverrideOptions}
                                slots={cardFineSlots}
                              />
                            </>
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
                                  {block.type === 'pillars' ? (
                                    <span
                                      className="block w-7 h-1 rounded-full"
                                      style={{ backgroundColor: cardTheme.getBarColor(0) }}
                                    />
                                  ) : (
                                    <p
                                      className={`text-[10px] font-medium truncate ${cardTheme.metaClass}`}
                                      style={cardTheme.metaStyle}
                                    >
                                      Subtítulo / Categoria
                                    </p>
                                  )}
                                  <p
                                    className={`text-[11px] font-semibold truncate ${cardTheme.titleClass}`}
                                    style={cardTheme.titleStyle}
                                  >
                                    Prévia do cartão ({cardTransp}% transp.)
                                  </p>
                                  {block.cardActionStyle === 'button' ? (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold ${cardTheme.buttonBorderClass}`}
                                      style={{
                                        backgroundColor: cardTheme.buttonBg,
                                        color: cardTheme.buttonText,
                                      }}
                                    >
                                      Botão de ação →
                                    </span>
                                  ) : (
                                    <p
                                      className="text-[11px] font-semibold truncate"
                                      style={{ color: cardTheme.actionColor }}
                                    >
                                      Botão de ação →
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {block.type === 'cards_grid' && (
                            <label className="flex items-start gap-2 pt-2 border-t border-stone-200/80 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={Boolean(block.hideFilters)}
                                onChange={(e) =>
                                  updateBlock(idx, {
                                    hideFilters: e.target.checked ? true : undefined,
                                  })
                                }
                                className="mt-0.5 rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                              />
                              <span className="text-xs text-stone-700 leading-snug">
                                <strong className="font-semibold">
                                  Ocultar abas de filtro acima da grade
                                </strong>
                                <span className="block text-[11px] text-stone-500">
                                  Quando 2 ou mais cartões possuem o campo &ldquo;Categoria para filtro&rdquo; preenchido, abas aparecem acima da grade. Marque esta opção se preferir não exibir filtros.
                                </span>
                              </span>
                            </label>
                          )}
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
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  maxLength={60}
                                  placeholder="Categoria p/ filtro (opcional, ex.: Oficinas)"
                                  value={sub.category || ''}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { category: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  maxLength={80}
                                  placeholder="Subtítulo / Data / Horário (ex.: 09 Jan - 8h)"
                                  value={sub.meta}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { meta: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                              </div>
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
