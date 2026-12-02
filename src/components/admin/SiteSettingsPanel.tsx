import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../../data/defaultAlemDoRecreio';
import { saveSiteSettings } from '../../services/cmsService';
import { SiteSettings, SocialLinkItem, SocialPlatformKey } from '../../types/cms';
import {
  buildPresetSocialLinks,
  getSocialPlatformMeta,
  isValidSocialUrl,
  sanitizeSocialLinksForDb,
  SOCIAL_PLATFORM_OPTIONS,
  SocialPlatformIcon,
} from '../../utils/socialLinks';
import { BRAND_COLOR_FIELDS } from '../../utils/themeResolver';
import { useModalA11y } from '../../utils/useModalA11y';
import { SiteLoadingScreen } from '../SiteLoadingScreen';
import { ImageUploadField } from './ImageUploadField';

interface SiteSettingsPanelProps {
  settings: SiteSettings;
  uid: string;
  onDirtyChange?: (dirty: boolean) => void;
}

type SettingsSectionKey = 'identity' | 'palette' | 'media' | 'contacts';

interface CollapsibleSettingsSectionProps {
  title: string;
  description: string;
  isExpanded: boolean;
  onToggle: () => void;
  collapsedSummary?: React.ReactNode;
  children: React.ReactNode;
}

const CollapsibleSettingsSection: React.FC<CollapsibleSettingsSectionProps> = ({
  title,
  description,
  isExpanded,
  onToggle,
  collapsedSummary,
  children,
}) => {
  return (
    <div
      className={`bg-white border border-stone-200 rounded-xl transition-colors ${
        isExpanded ? 'p-6 space-y-5' : 'px-6 py-4'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className={`w-full flex items-start justify-between gap-4 text-left group ${
          isExpanded ? 'border-b border-stone-100 pb-4' : ''
        }`}
        title={isExpanded ? 'Recolher seção' : 'Expandir seção'}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span className="mt-0.5 p-1 rounded border border-stone-200 bg-stone-50 text-stone-600 group-hover:bg-stone-100 group-hover:text-stone-900 shrink-0">
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
              {!isExpanded && collapsedSummary && (
                <div className="text-xs text-stone-500 flex items-center gap-2 shrink-0">
                  {collapsedSummary}
                </div>
              )}
            </div>
            <p className="text-xs text-stone-500 leading-relaxed">{description}</p>
          </div>
        </div>
      </button>

      {isExpanded && <div className="space-y-4">{children}</div>}
    </div>
  );
};

export const SiteSettingsPanel: React.FC<SiteSettingsPanelProps> = ({
  settings,
  uid,
  onDirtyChange,
}) => {
  const [form, setForm] = useState<SiteSettings>(() => ({
    ...settings,
    socialLinks: settings.socialLinks || [],
  }));
  const [baselineJson, setBaselineJson] = useState<string>(() =>
    JSON.stringify({ ...settings, socialLinks: settings.socialLinks || [] })
  );
  const [transparencyInput, setTransparencyInput] = useState<string>(
    String(settings.siteBackgroundTransparency ?? 16)
  );
  const [expandedSections, setExpandedSections] = useState<
    Record<SettingsSectionKey, boolean>
  >({
    identity: true,
    palette: false,
    media: false,
    contacts: false,
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loaderPreviewMode, setLoaderPreviewMode] = useState<'palette' | 'neutral' | null>(null);

  useEffect(() => {
    const normalized: SiteSettings = {
      ...settings,
      socialLinks: settings.socialLinks || [],
    };
    setForm(normalized);
    setBaselineJson(JSON.stringify(normalized));
    setTransparencyInput(String(settings.siteBackgroundTransparency ?? 16));
  }, [settings]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== baselineJson,
    [form, baselineJson]
  );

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

  useModalA11y(Boolean(loaderPreviewMode), () => setLoaderPreviewMode(null));

  const toggleSection = (key: SettingsSectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      const cleanedForm: SiteSettings = {
        ...form,
        socialLinks: sanitizeSocialLinksForDb(form.socialLinks),
      };
      await saveSiteSettings(cleanedForm, uid);
      setForm(cleanedForm);
      setBaselineJson(JSON.stringify(cleanedForm));
      setSavedNotice(true);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Não foi possível salvar as configurações.'
      );
    } finally {
      setSaving(false);
    }
  };

  const resetBrandColors = () => {
    setForm((prev) => ({
      ...prev,
      primaryColor: DEFAULT_SITE_SETTINGS.primaryColor,
      secondaryColor: DEFAULT_SITE_SETTINGS.secondaryColor,
      accentColor: DEFAULT_SITE_SETTINGS.accentColor,
      tealColor: DEFAULT_SITE_SETTINGS.tealColor,
      creamColor: DEFAULT_SITE_SETTINGS.creamColor,
      headerColor: DEFAULT_SITE_SETTINGS.headerColor,
      footerColor: DEFAULT_SITE_SETTINGS.footerColor,
    }));
  };

  const socialLinks = form.socialLinks || [];

  const updateSocialLinks = (updater: (prev: SocialLinkItem[]) => SocialLinkItem[]) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: updater(prev.socialLinks || []),
    }));
  };

  const addSocialLink = () => {
    updateSocialLinks((prev) => [
      ...prev,
      {
        id: `social-${Date.now()}-${prev.length}`,
        platform: 'instagram',
        url: '',
        label: '',
        visible: true,
      },
    ]);
  };

  const loadMainSocialPresets = () => {
    updateSocialLinks(() => buildPresetSocialLinks());
  };

  const updateSocialItem = (itemIdx: number, patch: Partial<SocialLinkItem>) => {
    updateSocialLinks((prev) =>
      prev.map((item, idx) => (idx === itemIdx ? { ...item, ...patch } : item))
    );
  };

  const removeSocialItem = (itemIdx: number) => {
    updateSocialLinks((prev) => prev.filter((_, idx) => idx !== itemIdx));
  };

  const configuredLogosCount = [
    form.logoHeaderUrl,
    form.logoFooterUrl,
    form.logoVerticalUrl,
    form.faviconUrl,
  ].filter((v) => Boolean((v || '').trim())).length;

  const activeSocialCount = socialLinks.filter(
    (s) => s.visible && isValidSocialUrl(s.url)
  ).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-2">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            Identidade Visual & Configuração White-Label
          </h2>
          <p className="text-xs text-stone-500">
            Personalize marca, cores, logotipos, contatos e redes sociais em seções organizadas.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Salvar Identidade'}
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Configurações de identidade atualizadas no site público.</span>
        </div>
      )}

      {saveError && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* 1. Identificação do Projeto */}
      <CollapsibleSettingsSection
        title="1. Identificação do Projeto"
        description="Define o nome da marca, slogan, textos de apresentação e assinatura exibidos no topo, nas abas do navegador e no rodapé."
        isExpanded={expandedSections.identity}
        onToggle={() => toggleSection('identity')}
        collapsedSummary={
          <span className="truncate max-w-[260px]">
            {form.siteName || 'Sem nome'}
            {form.tagline ? ` · ${form.tagline}` : ''}
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nome do Site
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Slogan / Tagline
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Subtítulo Institucional
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Texto do Rodapé
            </label>
            <input
              type="text"
              maxLength={240}
              value={form.footerText}
              onChange={(e) => setForm({ ...form, footerText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Descrição Institucional
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
        </div>
      </CollapsibleSettingsSection>

      {/* 2. Paleta de Cores Dinâmica */}
      <CollapsibleSettingsSection
        title="2. Paleta de Cores Dinâmica"
        description="As cores definidas aqui ficam disponíveis como opções rápidas ao montar blocos, fundos, botões e destaques nas páginas, mantendo todo o site harmônico."
        isExpanded={expandedSections.palette}
        onToggle={() => toggleSection('palette')}
        collapsedSummary={
          <span className="inline-flex items-center gap-1.5">
            {[
              form.primaryColor,
              form.secondaryColor,
              form.accentColor,
              form.tealColor,
              form.creamColor,
            ].map((hex, i) => (
              <span
                key={i}
                className="w-3.5 h-3.5 rounded-full border border-stone-300"
                style={{ backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#4A1D51' }}
              />
            ))}
          </span>
        }
      >
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setLoaderPreviewMode('palette')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-lg transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            Pré-visualizar animação de entrada
          </button>
          <button
            type="button"
            onClick={resetBrandColors}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Paleta Padrão
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BRAND_COLOR_FIELDS.map(({ key, label }) => (
            <div key={key} className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">{label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(form[key]) ? form[key] : '#4A1D51'}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-10 h-9 rounded border border-stone-300 cursor-pointer"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-stone-300 rounded-lg"
                />
              </div>
            </div>
          ))}
        </div>
      </CollapsibleSettingsSection>

      {/* 3. Logotipos, Favicon & Fundo Padrão */}
      <CollapsibleSettingsSection
        title="3. Logotipos, Favicon & Fundo Padrão"
        description="Centraliza os arquivos visuais da marca (logotipos do cabeçalho e rodapé, ícone da aba e imagem de fundo global opcional)."
        isExpanded={expandedSections.media}
        onToggle={() => toggleSection('media')}
        collapsedSummary={
          <span>
            {configuredLogosCount} arquivo(s)
            {form.siteBackgroundUrl?.trim()
              ? ` · fundo (${form.siteBackgroundTransparency ?? 16}% transp.)`
              : ''}
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <ImageUploadField
            label="Logo Cabeçalho (Horizontal)"
            value={form.logoHeaderUrl}
            onChange={(url) => setForm({ ...form, logoHeaderUrl: url })}
          />
          <ImageUploadField
            label="Logo Secundário / Selo"
            value={form.logoFooterUrl}
            onChange={(url) => setForm({ ...form, logoFooterUrl: url })}
          />
          <ImageUploadField
            label="Logo Vertical (Rodapé / Texto)"
            value={form.logoVerticalUrl}
            onChange={(url) => setForm({ ...form, logoVerticalUrl: url })}
          />
          <ImageUploadField
            label="Favicon (Ícone da Aba)"
            value={form.faviconUrl || ''}
            onChange={(url) => setForm({ ...form, faviconUrl: url })}
            placeholder="/assets/... ou envie um PNG"
          />
        </div>

        <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-700">
              Imagem de Fundo Padrão do Site (Opcional)
            </span>
            {form.siteBackgroundUrl && (
              <button
                type="button"
                onClick={() => setForm({ ...form, siteBackgroundUrl: '' })}
                className="text-[11px] font-medium text-rose-700 hover:underline"
              >
                Remover imagem de fundo
              </button>
            )}
          </div>
          <ImageUploadField
            label=""
            value={form.siteBackgroundUrl || ''}
            onChange={(url) => setForm({ ...form, siteBackgroundUrl: url })}
            placeholder="https://... ou envie uma textura / foto de fundo"
          />
          <p className="text-[11px] text-stone-500">
            Aparece atrás de todo o site quando configurada. Blocos com &ldquo;Imagem do Site&rdquo; exibem o fundo diretamente; blocos com cor sólida aplicam uma película translúcida de acordo com o percentual abaixo.
          </p>

          <div className="pt-2 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <label
                htmlFor="site-bg-transparency"
                className="block text-xs font-semibold text-stone-700"
              >
                Definir Percentual de transparência (%)
              </label>
              <p className="text-[11px] text-stone-500">
                0% = cores totalmente sólidas · 15% a 30% = transparência suave · 100% = totalmente transparente
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                id="site-bg-transparency"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={transparencyInput}
                onKeyDown={(e) => {
                  if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  if (digits === '') {
                    setTransparencyInput('');
                    setForm({ ...form, siteBackgroundTransparency: 0 });
                    return;
                  }
                  const clamped = Math.min(100, Math.max(0, parseInt(digits, 10)));
                  setTransparencyInput(String(clamped));
                  setForm({ ...form, siteBackgroundTransparency: clamped });
                }}
                onBlur={() => {
                  const normalized = Math.min(
                    100,
                    Math.max(0, Math.round(Number(form.siteBackgroundTransparency ?? 16)))
                  );
                  setTransparencyInput(String(normalized));
                  if (normalized !== form.siteBackgroundTransparency) {
                    setForm({ ...form, siteBackgroundTransparency: normalized });
                  }
                }}
                className="w-24 px-3 py-1.5 text-sm font-mono-tabular text-center border border-stone-300 rounded-lg bg-white"
              />
              <span className="text-xs font-semibold text-stone-600">%</span>
            </div>
          </div>
        </div>
      </CollapsibleSettingsSection>

      {/* 4. Contatos & Redes Sociais */}
      <CollapsibleSettingsSection
        title="4. Contatos & Redes Sociais"
        description="Define e-mail, telefone, localização e links sociais exibidos no bloco de contato e no rodapé do site."
        isExpanded={expandedSections.contacts}
        onToggle={() => toggleSection('contacts')}
        collapsedSummary={
          <span>
            {form.contactEmail || 'Sem e-mail'} · {activeSocialCount} rede(s) ativa(s)
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              E-mail de Contato
            </label>
            <input
              type="email"
              maxLength={120}
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Telefone
            </label>
            <input
              type="text"
              maxLength={40}
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Local / Território
            </label>
            <input
              type="text"
              maxLength={160}
              value={form.locationText}
              onChange={(e) => setForm({ ...form, locationText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
            />
          </div>
        </div>

        <div className="border-t border-stone-200 pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-semibold text-stone-800">Redes Sociais</h4>
              <p className="text-[11px] text-stone-500">
                Apenas redes marcadas em &ldquo;Exibir&rdquo; com endereço válido (http:// ou https://) aparecem no site público.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {socialLinks.length === 0 && (
                <button
                  type="button"
                  onClick={loadMainSocialPresets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-lg transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Carregar redes principais
                </button>
              )}
              <button
                type="button"
                disabled={socialLinks.length >= 20}
                onClick={addSocialLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar rede social
              </button>
            </div>
          </div>

          {socialLinks.length === 0 ? (
            <div className="p-5 bg-stone-50 border border-dashed border-stone-300 rounded-xl text-center space-y-1.5">
              <p className="text-xs text-stone-600">
                Nenhuma rede social cadastrada ainda.
              </p>
              <p className="text-[11px] text-stone-500">
                Use &ldquo;Carregar redes principais&rdquo; ou clique em &ldquo;+ Adicionar rede social&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {socialLinks.map((item, idx) => {
                const meta = getSocialPlatformMeta(item.platform);
                const trimmedUrl = (item.url || '').trim();
                const hasValidUrl = isValidSocialUrl(trimmedUrl);
                const missingUrlWarning = item.visible && !hasValidUrl;
                const invalidSyntaxWarning = !item.visible && Boolean(trimmedUrl) && !hasValidUrl;

                return (
                  <div
                    key={item.id}
                    className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
                      <label className="lg:col-span-2 inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={item.visible}
                          onChange={(e) =>
                            updateSocialItem(idx, { visible: e.target.checked })
                          }
                          className="rounded border-stone-300 text-stone-900 focus:ring-stone-900"
                        />
                        <span>Exibir</span>
                      </label>

                      <div className="lg:col-span-3 flex items-center gap-2">
                        <span
                          className="p-2 rounded-lg border border-stone-200 bg-white text-stone-700 shrink-0"
                          aria-hidden="true"
                        >
                          <SocialPlatformIcon platform={item.platform} className="w-4 h-4" />
                        </span>
                        <select
                          value={item.platform}
                          onChange={(e) =>
                            updateSocialItem(idx, {
                              platform: e.target.value as SocialPlatformKey,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-lg bg-white"
                          aria-label="Plataforma"
                        >
                          {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-4">
                        <input
                          type="url"
                          maxLength={500}
                          placeholder={meta.placeholderUrl}
                          value={item.url}
                          onChange={(e) => updateSocialItem(idx, { url: e.target.value })}
                          className={`w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white ${
                            missingUrlWarning || invalidSyntaxWarning
                              ? 'border-amber-400'
                              : 'border-stone-300'
                          }`}
                          aria-label={`URL de ${meta.label}`}
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <input
                          type="text"
                          maxLength={60}
                          placeholder={`Texto (padrão: ${meta.defaultDisplayText})`}
                          value={item.label || ''}
                          onChange={(e) => updateSocialItem(idx, { label: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-stone-300 rounded-lg bg-white"
                          aria-label="Texto de exibição (opcional)"
                        />
                      </div>

                      <div className="lg:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeSocialItem(idx)}
                          className="p-1.5 text-rose-700 border border-rose-200 bg-white rounded-lg hover:bg-rose-50"
                          aria-label={`Remover ${meta.label}`}
                          title="Remover rede social"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {(missingUrlWarning || invalidSyntaxWarning) && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-800 pl-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>
                          {trimmedUrl
                            ? 'Endereço inválido: use http:// ou https:// completo (ex.: https://instagram.com/suamarca) ou o link não será salvo.'
                            : 'Marque "Exibir" somente após preencher uma URL válida iniciando com http:// ou https://.'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CollapsibleSettingsSection>

      {loaderPreviewMode &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100]"
            onClick={() => setLoaderPreviewMode(null)}
          >
            <div
              className="fixed top-4 left-1/2 -translate-x-1/2 z-[101] flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-white/95 backdrop-blur-xs border border-stone-900/15 shadow-lg text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-semibold text-stone-800 px-1">
                Prévia do Carregamento:
              </span>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode('palette')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  loaderPreviewMode === 'palette'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Paleta Atual
              </button>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode('neutral')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  loaderPreviewMode === 'neutral'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                1º Acesso (Neutro)
              </button>
              <button
                type="button"
                onClick={() => setLoaderPreviewMode(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 text-stone-700 hover:bg-stone-100 font-medium"
              >
                <X className="w-3.5 h-3.5" />
                Fechar
              </button>
            </div>
            <SiteLoadingScreen
              forceMotion
              palette={
                loaderPreviewMode === 'palette'
                  ? {
                      primaryColor: form.primaryColor,
                      secondaryColor: form.secondaryColor,
                      accentColor: form.accentColor,
                      tealColor: form.tealColor,
                      creamColor: form.creamColor,
                    }
                  : null
              }
            />
          </div>,
          document.body
        )}
    </form>
  );
};
