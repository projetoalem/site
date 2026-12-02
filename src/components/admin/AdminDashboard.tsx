import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu as MenuIcon,
  Palette,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import {
  CmsAuthUser,
  enterDevSandboxAuth,
  signInWithEmailPassword,
  signOutCms,
} from '../../services/authService';
import {
  BlueprintImportPayload,
  importProjectBlueprint,
  seedAlemDoRecreioDefaults,
  subscribeAdminMenus,
  subscribeAdminPages,
  subscribeAdmins,
} from '../../services/cmsService';
import { isSupabaseConfigured, supabaseConfigError } from '../../supabase';
import {
  AdminUser,
  CmsPage,
  MenuItem,
  SiteSettings,
} from '../../types/cms';
import { useModalA11y } from '../../utils/useModalA11y';
import { MediaLibraryPanel } from './MediaLibraryPanel';
import { MenuManagerPanel } from './MenuManagerPanel';
import { AdminsPanel } from './MessagesAndAdminsPanel';
import { PageEditorPanel } from './PageEditorPanel';
import { SiteSettingsPanel } from './SiteSettingsPanel';

type AdminTab =
  | 'overview'
  | 'pages'
  | 'menus'
  | 'media'
  | 'settings'
  | 'admins';

interface AdminDashboardProps {
  user: CmsAuthUser | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  settings: SiteSettings;
  onBackToSite: () => void;
  onPreviewSlug: (slug: string) => void;
}

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Visão Geral',
  pages: 'Páginas & Blocos',
  menus: 'Menus Dinâmicos',
  media: 'Biblioteca de Mídia',
  settings: 'Identidade & Tema',
  admins: 'Administradores',
};

interface PendingNavigationAction {
  label: string;
  run: () => void;
}

interface ParsedImportPreview {
  fileName: string;
  payload: BlueprintImportPayload;
  hasSettings: boolean;
  menusCount: number;
  pagesCount: number;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  isAuthorizedAdmin,
  settings,
  onBackToSite,
  onPreviewSlug,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [adminsLoadError, setAdminsLoadError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingNavigationAction | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<ParsedImportPreview | null>(null);
  const [importing, setImporting] = useState(false);

  useModalA11y(Boolean(pendingAction), () => setPendingAction(null));
  useModalA11y(Boolean(importPreview), () => {
    if (!importing) setImportPreview(null);
  });

  useEffect(() => {
    if (!authReady || !user || !isAuthorizedAdmin) return;

    const unsubMenus = subscribeAdminMenus(setMenus);
    const unsubPages = subscribeAdminPages(setPages);
    const unsubAdmins = subscribeAdmins(
      (list) => {
        setAdmins(list);
        setAdminsLoadError(null);
      },
      (msg) => setAdminsLoadError(msg)
    );

    return () => {
      unsubMenus();
      unsubPages();
      unsubAdmins();
    };
  }, [authReady, user, isAuthorizedAdmin]);

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await signInWithEmailPassword(loginEmail, loginPassword);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível concluir a autenticação.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSeedDefaults = async (overwrite = false) => {
    if (!user) return;
    setSeeding(true);
    setSeedNotice(null);
    setAuthError(null);
    try {
      const count = await seedAlemDoRecreioDefaults(user.uid, overwrite);
      setSeedNotice(
        count > 0
          ? `${count} registros inicializados no banco de dados com sucesso.`
          : 'Todos os documentos padrão já existem no banco.'
      );
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível inicializar os dados padrão.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleExportBlueprint = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      cmsVersion: '1.1',
      siteSettings: settings,
      menus,
      pages,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${settings.siteName.toLowerCase().replace(/\s+/g, '-')}-cms-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAuthError(null);
    setSeedNotice(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BlueprintImportPayload;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Estrutura JSON inválida.');
      }

      const hasSettings = Boolean(parsed.siteSettings && typeof parsed.siteSettings === 'object');
      const menusCount = Array.isArray(parsed.menus) ? parsed.menus.length : 0;
      const pagesCount = Array.isArray(parsed.pages) ? parsed.pages.length : 0;

      if (!hasSettings && menusCount === 0 && pagesCount === 0) {
        throw new Error(
          'O arquivo JSON não contém siteSettings, menus ou pages compatíveis com este CMS.'
        );
      }

      setImportPreview({
        fileName: file.name,
        payload: parsed,
        hasSettings,
        menusCount,
        pagesCount,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível ler o arquivo JSON selecionado.'
      );
    }
  };

  const handleConfirmImport = async (replaceExisting: boolean) => {
    if (!user || !importPreview) return;
    setImporting(true);
    setAuthError(null);
    setSeedNotice(null);
    try {
      const result = await importProjectBlueprint(importPreview.payload, user.uid, {
        replaceExisting,
        existingMenus: menus,
        existingPages: pages,
      });
      setImportPreview(null);
      setSeedNotice(
        `Importação concluída (${replaceExisting ? 'substituição completa' : 'mesclagem'}): ${
          result.pagesCount
        } página(s), ${result.menusCount} item(ns) de menu${
          result.settingsUpdated ? ' e identidade visual atualizada' : ''
        }.`
      );
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Falha ao importar os dados do arquivo JSON.'
      );
    } finally {
      setImporting(false);
    }
  };

  const guardUnsaved = (action: () => void, label: string) => {
    if (hasUnsavedChanges) {
      setPendingAction({ label, run: action });
      return;
    }
    action();
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <p className="text-sm text-stone-600">Verificando sessão administrativa...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-8 space-y-6">
          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: settings.secondaryColor }}
            >
              Área Administrativa
            </p>
            <h1 className="text-2xl font-bold text-stone-900">
              Painel CMS · {settings.siteName}
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              Entre com um e-mail e senha de administrador cadastrado no banco de dados para gerenciar páginas, blocos, menus e identidade visual.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2.5">
              <div className="space-y-1">
                <p className="font-semibold">Banco Supabase ainda não conectado</p>
                <p>
                  {supabaseConfigError
                    ? supabaseConfigError
                    : (
                      <>
                        Configure <code className="font-mono">VITE_SUPABASE_URL</code> e{' '}
                        <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> no Netlify (ou{' '}
                        <code className="font-mono">.env</code>) e execute <code className="font-mono">supabase/schema.sql</code>.
                      </>
                    )}
                </p>
              </div>
              {import.meta.env.DEV && !isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={enterDevSandboxAuth}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg transition-colors"
                >
                  Entrar em Modo Teste (Desenvolvimento)
                </button>
              )}
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {authError}
            </div>
          )}

          <div className="space-y-4">
            <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  E-mail do Administrador
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@seusite.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Senha
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting || !isSupabaseConfigured}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
                style={{ backgroundColor: settings.primaryColor }}
              >
                <LogIn className="w-4 h-4" />
                {authSubmitting ? 'Entrando...' : 'Entrar no Painel'}
              </button>
            </form>

            <p className="text-[11px] text-stone-500 leading-relaxed">
              Acesso restrito a administradores previamente autorizados.
            </p>

            <button
              type="button"
              onClick={onBackToSite}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-xl hover:bg-stone-50"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar ao Site Público
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-stone-200 rounded-2xl p-8 space-y-5">
          <h1 className="text-xl font-bold text-stone-900">Acesso Restrito à Equipe Editorial</h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Você entrou como <strong>{user.email}</strong>, mas{' '}
            {!user.emailVerified
              ? 'seu e-mail ainda precisa ser confirmado antes de acessar o painel.'
              : 'este usuário ainda não está na lista de administradores deste projeto.'}
          </p>
          <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-1">
            <p className="text-xs font-semibold text-stone-700">Seu UID para autorização:</p>
            <p className="text-xs font-mono-tabular text-stone-900 break-all">{user.uid}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void signOutCms()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-stone-800 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              Trocar de Conta
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao Site Público
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalBlocks = pages.reduce((acc, p) => acc + (p.blocks?.length || 0), 0);

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'overview', label: 'Visão Geral', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'pages', label: 'Páginas & Blocos', icon: <FileText className="w-4 h-4" />, count: pages.length },
    { id: 'menus', label: 'Menus Dinâmicos', icon: <MenuIcon className="w-4 h-4" />, count: menus.length },
    { id: 'media', label: 'Biblioteca de Mídia', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'settings', label: 'Identidade & Tema', icon: <Palette className="w-4 h-4" /> },
    { id: 'admins', label: 'Administradores', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F5F4F1] flex flex-col lg:flex-row">
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-stone-200 flex flex-col shrink-0">
        <div className="p-5 border-b border-stone-200 flex items-center justify-between gap-2 lg:block">
          <div className="min-w-0">
            <p className="font-brush text-2xl font-bold truncate" style={{ color: settings.primaryColor }}>
              {settings.siteName}
            </p>
            <p className="text-xs text-stone-500">Gestor de Conteúdo (CMS)</p>
          </div>
          <div className="flex items-center gap-1.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => guardUnsaved(onBackToSite, 'voltar ao site público')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-stone-200 rounded-lg hover:bg-stone-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Site
            </button>
            <button
              type="button"
              onClick={() => guardUnsaved(() => void signOutCms(), 'sair do painel')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
              aria-label="Sair do painel"
            >
              <LogOut className="w-3.5 h-3.5" /> Sair
            </button>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto" aria-label="Menu do CMS">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === activeTab) return;
                  guardUnsaved(() => setActiveTab(item.id), `abrir "${item.label}"`);
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-white'
                    : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                }`}
                style={active ? { backgroundColor: settings.primaryColor } : undefined}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      active ? 'text-white/85' : 'text-stone-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-stone-200 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-stone-900 truncate">{user.displayName || 'Admin'}</p>
            <p className="text-stone-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => guardUnsaved(() => void signOutCms(), 'sair do painel')}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-stone-200 px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-stone-500 truncate">
            <span className="font-medium text-stone-800">Painel CMS</span>
            <span aria-hidden="true">/</span>
            <span className="text-stone-600">{TAB_LABELS[activeTab]}</span>
            {hasUnsavedChanges && (
              <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-medium text-[11px]">
                Alterações não salvas
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => guardUnsaved(onBackToSite, 'voltar ao site público')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-stone-800 border border-stone-300 rounded-lg hover:bg-stone-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ver Site Público
          </button>
        </header>

        <main className="p-6 lg:p-8 max-w-6xl w-full space-y-6">
          {import.meta.env.DEV && !isSupabaseConfigured && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Modo Teste (Desenvolvimento):</strong> as alterações ficam apenas em memória nesta sessão para teste visual. Em produção (build), o login real continua obrigatório.
            </div>
          )}

          {seedNotice && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{seedNotice}</span>
            </div>
          )}

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
              {authError}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-stone-500">Páginas no CMS</p>
                  <p className="text-2xl font-bold text-stone-900 tabular-nums">{pages.length}</p>
                  <p className="text-xs text-stone-500">
                    {pages.filter((p) => p.status === 'published').length} publicadas
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-stone-500">Blocos Modulares</p>
                  <p className="text-2xl font-bold text-stone-900 tabular-nums">{totalBlocks}</p>
                  <p className="text-xs text-stone-500">Distribuídos nas páginas</p>
                </div>
                <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-stone-500">Itens de Menu</p>
                  <p className="text-2xl font-bold text-stone-900 tabular-nums">{menus.length}</p>
                  <p className="text-xs text-stone-500">Cabeçalho e rodapé</p>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-stone-900">
                  Ferramenta Escalável & Portabilidade White-Label
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed max-w-3xl">
                  Toda a estrutura de menus, páginas por blocos e identidade visual é armazenada de forma desacoplada no banco de dados. Você pode exportar a configuração atual em JSON ou adaptar cores, logos e páginas para reutilizar esta mesma plataforma em novos projetos.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleExportBlueprint}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-stone-800 border border-stone-300 rounded-lg hover:bg-stone-50"
                  >
                    <Download className="w-4 h-4" />
                    Exportar JSON do Projeto
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-stone-800 border border-stone-300 rounded-lg hover:bg-stone-50"
                  >
                    <Upload className="w-4 h-4" />
                    Importar JSON do Projeto
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleSelectImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => handleSeedDefaults(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50"
                  >
                    <Database className="w-4 h-4" />
                    Completar Itens Padrão Faltantes
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pages' && (
            <PageEditorPanel
              pages={pages}
              settings={settings}
              uid={user.uid}
              onPreviewSlug={(slug) =>
                guardUnsaved(() => onPreviewSlug(slug), `visualizar "/${slug}"`)
              }
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'menus' && (
            <MenuManagerPanel menus={menus} pages={pages} uid={user.uid} />
          )}

          {activeTab === 'media' && <MediaLibraryPanel />}

          {activeTab === 'settings' && (
            <SiteSettingsPanel
              settings={settings}
              uid={user.uid}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}

          {activeTab === 'admins' && (
            <AdminsPanel
              admins={admins}
              currentUid={user.uid}
              currentEmail={user.email}
              loadError={adminsLoadError}
            />
          )}
        </main>
      </div>

      {pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-guard-title"
          onClick={() => setPendingAction(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-stone-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 id="unsaved-guard-title" className="text-base font-bold text-stone-900">
                  Alterações não salvas
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Você fez edições que ainda não foram salvas no banco. Deseja descartar essas alterações para {pendingAction.label}?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50"
              >
                Continuar editando
              </button>
              <button
                type="button"
                onClick={() => {
                  const run = pendingAction.run;
                  setPendingAction(null);
                  setHasUnsavedChanges(false);
                  run();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Descartar alterações
              </button>
            </div>
          </div>
        </div>
      )}

      {importPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-json-title"
          onClick={() => {
            if (!importing) setImportPreview(null);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-stone-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 id="import-json-title" className="text-base font-bold text-stone-900">
                  Importar Configuração JSON
                </h3>
                <p className="text-xs text-stone-500">
                  Arquivo selecionado: <strong className="text-stone-700">{importPreview.fileName}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportPreview(null)}
                aria-label="Fechar"
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 space-y-1.5">
              <p className="font-semibold text-stone-900">Conteúdo detectado no backup:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Identidade Visual & Tema: {importPreview.hasSettings ? 'Sim' : 'Não incluído'}</li>
                <li>Menus dinâmicos: {importPreview.menusCount} item(ns)</li>
                <li>Páginas modulares: {importPreview.pagesCount} página(s)</li>
              </ul>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
              <strong>Mesclar</strong> atualiza os itens presentes no arquivo e preserva páginas/menus extras já existentes.{' '}
              <strong>Substituir tudo</strong> remove páginas e menus que não estiverem neste JSON.
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportPreview(null)}
                className="px-3.5 py-2 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleConfirmImport(false)}
                className="px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: settings.primaryColor }}
              >
                {importing ? 'Importando...' : 'Mesclar com existentes'}
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleConfirmImport(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
              >
                {importing ? 'Importando...' : 'Substituir tudo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
