import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  FileText,
  Plus,
  Save,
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
  CmsPage,
  PageBlock,
  PageBlockSubItem,
  PublishStatus,
  resolveBlockBackgroundKey,
  SiteSettings,
  sanitizeSlug,
} from '../../types/cms';
import { parseVideoEmbedUrl } from '../../utils/mediaAndSanitize';
import { ImageUploadField } from './ImageUploadField';
import { RichTextEditorField } from './RichTextEditorField';

interface PageEditorPanelProps {
  pages: CmsPage[];
  settings: SiteSettings;
  uid: string;
  onPreviewSlug: (slug: string) => void;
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
            : type === 'video_embed'
              ? 'Vídeo em Destaque'
              : type === 'html_embed'
                ? 'Conteúdo Incorporado'
                : type === 'cta_banner'
                  ? 'Participe desta iniciativa'
                  : type === 'contact_section'
                    ? 'Fale Conosco'
                    : 'Nova seção de conteúdo',
  subheading: type === 'html_embed' ? '' : 'Subtítulo da seção',
  body:
    type === 'html_embed'
      ? '<h3>Título em HTML</h3>\n<p>Cole aqui seu conteúdo HTML ou iframe de formulário/mapa.</p>'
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
  accent: type === 'cta_banner' ? 'orange' : 'purple',
  ctaLabel: type === 'hero' || type === 'cta_banner' ? 'Saiba mais' : '',
  ctaUrl: type === 'hero' || type === 'cta_banner' ? 'contato' : '',
  imageUrl: '',
  videoUrl: '',
  columns: 3,
  imageFit: 'cover',
  items:
    type === 'pillars' || type === 'gallery' || type === 'cards_grid'
      ? [
          {
            title:
              type === 'pillars'
                ? '01. Novo Pilar'
                : type === 'gallery'
                  ? 'Registro da Oficina'
                  : 'Novo Destaque',
            description: 'Descrição resumida exibida no cartão.',
            meta: type === 'cards_grid' ? 'Arte · 2026' : 'Categoria',
            imageUrl: '',
            fullText: '',
            linkUrl: '',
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

export const PageEditorPanel: React.FC<PageEditorPanelProps> = ({
  pages,
  settings,
  uid,
  onPreviewSlug,
}) => {
  const [editingPage, setEditingPage] = useState<CmsPage | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newBlockType, setNewBlockType] = useState<BlockType>('rich_text');

  const backgroundOptions: Array<{ key: BlockBackgroundKey; label: string; hex: string }> = [
    { key: 'white', label: 'Branco', hex: '#FFFFFF' },
    { key: 'neutral', label: 'Off-White', hex: '#FAF8F5' },
    { key: 'cream', label: 'Creme', hex: settings.creamColor },
    { key: 'purple', label: 'Roxo', hex: settings.primaryColor },
    { key: 'magenta', label: 'Magenta', hex: settings.secondaryColor },
    { key: 'orange', label: 'Laranja', hex: settings.accentColor },
    { key: 'teal', label: 'Teal', hex: settings.tealColor },
  ];

  const accentOptions: Array<{ key: BrandAccentKey; label: string; hex: string }> = [
    { key: 'purple', label: 'Roxo', hex: settings.primaryColor },
    { key: 'magenta', label: 'Magenta', hex: settings.secondaryColor },
    { key: 'orange', label: 'Laranja', hex: settings.accentColor },
    { key: 'teal', label: 'Teal', hex: settings.tealColor },
  ];

  const startNewPage = () => {
    setIsNew(true);
    setNotice(null);
    setErrorMsg(null);
    setEditingPage({
      id: '',
      slug: '',
      title: '',
      seoDescription: '',
      status: 'draft',
      showInSitemap: true,
      blocks: [createEmptyBlock('rich_text')],
    });
  };

  const startEditPage = (page: CmsPage) => {
    setIsNew(false);
    setNotice(null);
    setErrorMsg(null);
    setEditingPage(JSON.parse(JSON.stringify(page)) as CmsPage);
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
      setNotice('Página salva no Firestore com sucesso.');
      setEditingPage(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar a página no Firestore.'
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
          title: block.type === 'video_embed' ? 'Vídeo Complementar' : 'Novo item',
          description: '',
          meta: '',
          imageUrl: '',
          fullText: '',
          linkUrl: '',
        },
      ],
    });
  };

  const removeSubItem = (blockIndex: number, itemIndex: number) => {
    if (!editingPage) return;
    const block = editingPage.blocks[blockIndex];
    updateBlock(blockIndex, {
      items: block.items.filter((_, idx) => idx !== itemIndex),
    });
  };

  if (editingPage) {
    return (
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-stone-200 rounded-xl p-5">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              {isNew ? 'Nova Página Modular' : `Editando: ${editingPage.title}`}
            </h2>
            <p className="text-xs text-stone-500">
              Monte a estrutura da página adicionando e ordenando blocos de conteúdo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingPage(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg"
            >
              <X className="w-4 h-4" />
              Cancelar
            </button>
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

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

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
        </div>

        {/* Modular Block Builder */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-stone-900">
              Blocos da Página ({editingPage.blocks.length}/20)
            </h3>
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
                onClick={() =>
                  setEditingPage({
                    ...editingPage,
                    blocks: [...editingPage.blocks, createEmptyBlock(newBlockType)],
                  })
                }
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
              block.type === 'cta_banner';
            const supportsGridOptions = block.type === 'gallery' || block.type === 'cards_grid';

            const currentBgKey = resolveBlockBackgroundKey(block);
            const currentBgHex =
              backgroundOptions.find((o) => o.key === currentBgKey)?.hex || '#FFFFFF';
            const currentAccentKey: BrandAccentKey =
              block.accent === 'cream' ? 'purple' : block.accent || 'purple';
            const currentAccentHex =
              accentOptions.find((o) => o.key === currentAccentKey)?.hex || settings.primaryColor;
            const previewBgIsDark = isDarkHexSimple(currentBgHex);
            const previewBtnIsDark = isDarkHexSimple(currentAccentHex);

            return (
              <div
                key={block.id}
                className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-stone-400">#{idx + 1}</span>
                    <span className="font-semibold text-stone-900">
                      {BLOCK_TYPE_LABELS[block.type] || block.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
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
                      onClick={() => removeBlock(idx)}
                      className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 ml-2"
                      title="Remover bloco"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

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
                    onChange={(next) => updateBlock(idx, { body: next })}
                  />
                )}

                {block.type === 'hero' && (
                  <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-700">
                        Imagem da Capa (Opcional — respeita transparência PNG)
                      </span>
                      {block.imageUrl && (
                        <button
                          type="button"
                          onClick={() => updateBlock(idx, { imageUrl: '' })}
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
                      placeholder="https://... ou envie um PNG transparente / foto para a capa"
                    />
                    <p className="text-[11px] text-stone-500">
                      Se deixar vazio, a capa exibe apenas o título, texto e botões. Imagens PNG transparentes aparecem diretamente sobre a cor de fundo da seção.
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
                                style={{ backgroundColor: opt.hex }}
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
                    </div>
                  </div>

                  {/* Mini Live Visual Preview of Background + Button/Details */}
                  <div
                    className="rounded-lg border border-stone-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    style={{ backgroundColor: currentBgHex }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-1.5 h-7 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            (currentBgKey as string) === (currentAccentKey as string)
                              ? previewBgIsDark
                                ? settings.creamColor
                                : settings.primaryColor
                              : currentAccentHex,
                        }}
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-[11px] font-semibold uppercase tracking-wider truncate ${
                            previewBgIsDark ? 'text-white/80' : 'text-stone-500'
                          }`}
                        >
                          Prévia da combinação
                        </p>
                        <p
                          className={`text-xs font-semibold truncate ${
                            previewBgIsDark ? 'text-white' : 'text-stone-900'
                          }`}
                        >
                          {block.heading || 'Título da seção'}
                        </p>
                      </div>
                    </div>
                    <span
                      className="px-3 py-1 text-[11px] font-semibold rounded-md shrink-0 border border-black/10"
                      style={{
                        backgroundColor: currentAccentHex,
                        color: previewBtnIsDark ? '#FFFFFF' : '#1C1917',
                      }}
                    >
                      {block.ctaLabel || 'Botão / Destaque'}
                    </span>
                  </div>
                </div>

                {(supportsGridOptions || supportsCta) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
                    {supportsGridOptions && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-stone-600 mb-1">
                            Colunas na Grade
                          </label>
                          <select
                            value={block.columns || 3}
                            onChange={(e) =>
                              updateBlock(idx, {
                                columns: Number(e.target.value) as 2 | 3 | 4,
                              })
                            }
                            className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg bg-white"
                          >
                            <option value={2}>2 Colunas</option>
                            <option value={3}>3 Colunas</option>
                            <option value={4}>4 Colunas</option>
                          </select>
                        </div>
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
                      </>
                    )}

                    {supportsCta && (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-stone-600 mb-1">
                            Texto do Botão (opcional)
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
                            Destino do Botão (slug ou URL)
                          </label>
                          <input
                            type="text"
                            maxLength={200}
                            value={block.ctaUrl}
                            onChange={(e) => updateBlock(idx, { ctaUrl: e.target.value })}
                            className="w-full px-3 py-1.5 text-sm border border-stone-300 rounded-lg"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {(block.type === 'pillars' ||
                  block.type === 'gallery' ||
                  block.type === 'cards_grid' ||
                  block.type === 'video_embed') && (
                  <div className="border-t border-stone-100 pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-700">
                        {block.type === 'gallery'
                          ? `Fotos da Galeria (${block.items.length}/18)`
                          : block.type === 'video_embed'
                            ? `Vídeos Adicionais em Grade (${block.items.length}/18)`
                            : `Cartões / Itens (${block.items.length}/18)`}
                      </span>
                      <button
                        type="button"
                        disabled={block.items.length >= 18}
                        onClick={() => addSubItem(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A1D51] hover:underline disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {block.type === 'gallery'
                          ? 'Adicionar Foto'
                          : block.type === 'video_embed'
                            ? 'Adicionar Vídeo'
                            : 'Adicionar Cartão'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {block.items.map((sub, subIdx) => {
                        const parsedSubVideo =
                          block.type === 'video_embed' && sub.linkUrl
                            ? parseVideoEmbedUrl(sub.linkUrl)
                            : null;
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
                              <button
                                type="button"
                                onClick={() => removeSubItem(idx, subIdx)}
                                className="p-1 text-rose-700 hover:bg-rose-100 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <input
                              type="text"
                              placeholder={
                                block.type === 'gallery'
                                  ? 'Tag / Ano (opcional)'
                                  : 'Categoria / Data (ex.: Arte · Março 2026)'
                              }
                              value={sub.meta}
                              onChange={(e) => updateSubItem(idx, subIdx, { meta: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                            />

                            <RichTextEditorField
                              rows={2}
                              maxLength={400}
                              showLegend={false}
                              placeholder={
                                block.type === 'gallery'
                                  ? 'Legenda da foto (aceita **negrito**, *itálico*)'
                                  : 'Resumo exibido no cartão (aceita **negrito**, *itálico*)'
                              }
                              value={sub.description}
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
                              <>
                                <RichTextEditorField
                                  rows={3}
                                  maxLength={4000}
                                  placeholder="Texto completo ao clicar no cartão (opcional)"
                                  value={sub.fullText || ''}
                                  onChange={(next) =>
                                    updateSubItem(idx, subIdx, { fullText: next })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  placeholder="Link externo ou slug ao clicar (se não usar texto completo)"
                                  value={sub.linkUrl || ''}
                                  onChange={(e) =>
                                    updateSubItem(idx, subIdx, { linkUrl: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded bg-white"
                                />
                              </>
                            )}

                            {(block.type === 'gallery' || block.type === 'cards_grid') && (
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
              </div>
            );
          })}
        </div>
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
