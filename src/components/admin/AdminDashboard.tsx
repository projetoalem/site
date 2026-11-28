import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu as MenuIcon,
  Palette,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  CmsAuthUser,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutCms,
  signUpWithEmailPassword,
} from '../../services/authService';
import {
  seedAlemDoRecreioDefaults,
  subscribeAdminMenus,
  subscribeAdminPages,
  subscribeAdmins,
  subscribeContactMessages,
} from '../../services/cmsService';
import { isSupabaseConfigured } from '../../supabase';
import {
  AdminUser,
  CmsPage,
  ContactMessage,
  MenuItem,
  SiteSettings,
} from '../../types/cms';
import { MenuManagerPanel } from './MenuManagerPanel';
import { AdminsPanel, MessagesPanel } from './MessagesAndAdminsPanel';
import { PageEditorPanel } from './PageEditorPanel';
import { SiteSettingsPanel } from './SiteSettingsPanel';

type AdminTab =
  | 'overview'
  | 'pages'
  | 'menus'
  | 'settings'
  | 'messages'
  | 'admins';

interface AdminDashboardProps {
  user: CmsAuthUser | null;
  authReady: boolean;
  isAuthorizedAdmin: boolean;
  settings: SiteSettings;
  hasDbSettings: boolean;
  onBackToSite: () => void;
  onPreviewSlug: (slug: string) => void;
}

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Visão Geral',
  pages: 'Páginas & Blocos',
  menus: 'Menus Dinâmicos',
  settings: 'Identidade & Tema',
  messages: 'Mensagens',
  admins: 'Administradores',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  isAuthorizedAdmin,
  settings,
  hasDbSettings,
  onBackToSite,
  onPreviewSlug,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isAuthorizedAdmin) return;

    const unsubMenus = subscribeAdminMenus(setMenus);
    const unsubPages = subscribeAdminPages(setPages);
    const unsubMessages = subscribeContactMessages(setMessages);
    const unsubAdmins = subscribeAdmins(setAdmins);

    return () => {
      unsubMenus();
      unsubPages();
      unsubMessages();
      unsubAdmins();
    };
  }, [authReady, user, isAuthorizedAdmin]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível concluir o login com Google.'
      );
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthSubmitting(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailPassword(loginEmail, loginPassword);
      } else {
        const res = await signUpWithEmailPassword(loginEmail, loginPassword);
        if (res.needsEmailConfirmation) {
          setAuthNotice(
            'Cadastro criado! Confirme seu e-mail no link enviado (ou confirme o usuário no painel do Supabase) e depois faça login.'
          );
          setAuthMode('login');
        }
      }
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
              {isSupabaseConfigured
                ? 'Entre com seu e-mail e senha autorizados para gerenciar páginas, blocos, menus e identidade visual.'
                : 'Entre com sua conta Google autorizada para gerenciar páginas, blocos, menus e identidade visual.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {authError}
            </div>
          )}

          {authNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {authNotice}
            </div>
          )}

          {isSupabaseConfigured ? (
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
                    placeholder="seuemail@exemplo.com"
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
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
                  style={{ backgroundColor: settings.primaryColor }}
                >
                  <LogIn className="w-4 h-4" />
                  {authSubmitting
                    ? 'Aguarde...'
                    : authMode === 'login'
                      ? 'Entrar no Painel'
                      : 'Criar Acesso'}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === 'login' ? 'signup' : 'login');
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className="underline hover:text-stone-900"
                >
                  {authMode === 'login'
                    ? 'Primeiro acesso? Criar senha'
                    : 'Já tenho conta — fazer login'}
                </button>
              </div>

              <button
                type="button"
                onClick={onBackToSite}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-xl hover:bg-stone-50"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar ao Site Público
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white rounded-xl hover:opacity-90 transition-opacity"
                style={{ backgroundColor: settings.primaryColor }}
              >
                <LogIn className="w-4 h-4" />
                Entrar com Google
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-xl hover:bg-stone-50"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar ao Site Público
              </button>
            </div>
          )}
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

  const unreadMessages = messages.filter((m) => m.status === 'new').length;
  const totalBlocks = pages.reduce((acc, p) => acc + (p.blocks?.length || 0), 0);
  const needsSeed = !hasDbSettings || pages.length === 0 || menus.length === 0;

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'overview', label: 'Visão Geral', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'pages', label: 'Páginas & Blocos', icon: <FileText className="w-4 h-4" />, count: pages.length },
    { id: 'menus', label: 'Menus Dinâmicos', icon: <MenuIcon className="w-4 h-4" />, count: menus.length },
    { id: 'settings', label: 'Identidade & Tema', icon: <Palette className="w-4 h-4" /> },
    { id: 'messages', label: 'Mensagens', icon: <Mail className="w-4 h-4" />, count: unreadMessages },
    { id: 'admins', label: 'Administradores', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F5F4F1] flex flex-col lg:flex-row">
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-stone-200 flex flex-col shrink-0">
        <div className="p-5 border-b border-stone-200 flex items-center justify-between lg:block">
          <div>
            <p className="font-brush text-2xl font-bold" style={{ color: settings.primaryColor }}>
              {settings.siteName}
            </p>
            <p className="text-xs text-stone-500">Gestor de Conteúdo (CMS)</p>
          </div>
          <button
            type="button"
            onClick={onBackToSite}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 rounded-lg"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Site
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto" aria-label="Menu do CMS">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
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
            onClick={() => void signOutCms()}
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
          </div>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-stone-800 border border-stone-300 rounded-lg hover:bg-stone-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ver Site Público
          </button>
        </header>

        <main className="p-6 lg:p-8 max-w-6xl w-full space-y-6">
          {needsSeed && (
            <div className="bg-white border border-amber-300 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#F28C28]" />
                  Banco de dados pronto para inicialização
                </h2>
                <p className="text-xs text-stone-600">
                  Carregue as páginas, blocos, menus e identidade visual padrão do projeto Além do Recreio no banco de dados para começar a editar.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => handleSeedDefaults(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                style={{ backgroundColor: settings.primaryColor }}
              >
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Inicializando...' : 'Inicializar Conteúdo no Banco'}
              </button>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
                  <p className="text-xs text-stone-500">Mensagens Recebidas</p>
                  <p className="text-2xl font-bold text-stone-900 tabular-nums">
                    {messages.length}
                  </p>
                  <p className="text-xs text-stone-500">{unreadMessages} não lidas</p>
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
              onPreviewSlug={onPreviewSlug}
            />
          )}

          {activeTab === 'menus' && (
            <MenuManagerPanel menus={menus} pages={pages} uid={user.uid} />
          )}

          {activeTab === 'settings' && (
            <SiteSettingsPanel settings={settings} uid={user.uid} />
          )}

          {activeTab === 'messages' && <MessagesPanel messages={messages} />}

          {activeTab === 'admins' && <AdminsPanel admins={admins} currentUid={user.uid} />}
        </main>
      </div>
    </div>
  );
};
