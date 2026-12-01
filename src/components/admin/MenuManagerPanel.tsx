import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Plus, Save, Trash2, X } from 'lucide-react';
import { deleteMenuItem, saveMenuItem } from '../../services/cmsService';
import { CmsPage, MenuItem, MenuLinkType, MenuLocation } from '../../types/cms';

interface MenuManagerPanelProps {
  menus: MenuItem[];
  pages: CmsPage[];
  uid: string;
}

export const MenuManagerPanel: React.FC<MenuManagerPanelProps> = ({ menus, pages, uid }) => {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startNew = (location: MenuLocation) => {
    setIsNew(true);
    setNotice(null);
    setError(null);
    const sameLoc = menus.filter((m) => m.location === location);
    setEditing({
      id: '',
      label: '',
      location,
      linkType: 'page',
      target: pages[0]?.slug || 'home',
      order: sameLoc.length + 1,
      parentId: '',
      visible: true,
      openInNewTab: false,
    });
  };

  const startEdit = (item: MenuItem) => {
    setIsNew(false);
    setNotice(null);
    setError(null);
    setEditing({ ...item });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await saveMenuItem(editing, uid, isNew);
      setNotice('Menu atualizado com sucesso.');
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o item do menu.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (item: MenuItem) => {
    setError(null);
    try {
      await saveMenuItem({ ...item, visible: !item.visible }, uid, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar a visibilidade.');
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteMenuItem(id);
      setConfirmDeleteId(null);
      setNotice('Item removido do menu.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível remover o item.');
    }
  };

  const renderLocationTable = (location: MenuLocation, title: string) => {
    const list = menus
      .filter((m) => m.location === location)
      .sort((a, b) => a.order - b.order);

    const parentMap = new Map(list.map((m) => [m.id, m.label]));

    return (
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-4 bg-stone-50">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
            <p className="text-xs text-stone-500">
              {list.length} itens configurados · Ordenação numérica crescente
              {location === 'header'
                ? ' · Itens além da largura da tela vão automaticamente para "Mais ▾"'
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => startNew(location)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Link
          </button>
        </div>

        {list.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500">
            Nenhum item cadastrado neste menu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-100 text-xs font-semibold text-stone-500">
                  <th className="py-2.5 px-4">Ordem</th>
                  <th className="py-2.5 px-4">Rótulo</th>
                  <th className="py-2.5 px-4">Hierarquia</th>
                  <th className="py-2.5 px-4">Destino</th>
                  <th className="py-2.5 px-4">Visibilidade</th>
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {list.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50/70">
                    <td className="py-2.5 px-4 font-mono-tabular text-xs text-stone-500">
                      {item.order}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-stone-900">
                      {item.parentId ? `↳ ${item.label}` : item.label}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-stone-500">
                      {item.parentId ? `Submenu de ${parentMap.get(item.parentId) || item.parentId}` : 'Principal'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-xs text-stone-600">
                      {item.linkType === 'page' ? `/${item.target}` : item.target}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleVisible(item)}
                        className={`inline-flex items-center gap-1 font-medium ${
                          item.visible ? 'text-emerald-700' : 'text-stone-400'
                        }`}
                      >
                        {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {item.visible ? 'Visível' : 'Oculto'}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="px-2.5 py-1 text-xs font-medium text-[#4A1D51] border border-[#4A1D51]/30 rounded hover:bg-[#4A1D51]/5"
                      >
                        Editar
                      </button>
                      {confirmDeleteId === item.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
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
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="px-2 py-1 text-xs font-medium text-rose-700 border border-rose-200 rounded hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const potentialParents = editing
    ? menus.filter(
        (m) => m.location === editing.location && !m.parentId && m.id !== editing.id
      )
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-stone-900">Gestor de Menus Dinâmicos</h2>
        <p className="text-xs text-stone-500">
          Configure os links, submenus e ordenação do cabeçalho e do rodapé do site público.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-sm font-semibold text-stone-900">
              {isNew ? 'Novo Item de Menu' : `Editar Item: ${editing.label}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 text-stone-500 hover:bg-stone-100 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Rótulo do Link
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={editing.label}
                onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                placeholder="Ex.: O Projeto"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Posição do Menu
              </label>
              <select
                value={editing.location}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    location: e.target.value as MenuLocation,
                    parentId: '',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="header">Cabeçalho (Header)</option>
                <option value="footer">Rodapé (Footer)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Ordem de Exibição
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={editing.order}
                onChange={(e) =>
                  setEditing({ ...editing, order: parseInt(e.target.value, 10) || 0 })
                }
                className="w-full px-3 py-2 text-sm tabular-nums border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Tipo de Link
              </label>
              <select
                value={editing.linkType}
                onChange={(e) => {
                  const nextType = e.target.value as MenuLinkType;
                  const nextTarget =
                    nextType === 'page'
                      ? pages.some((p) => p.slug === editing.target)
                        ? editing.target
                        : pages[0]?.slug || 'home'
                      : /^(https?:\/\/|mailto:|tel:)/i.test(editing.target)
                        ? editing.target
                        : '';
                  setEditing({ ...editing, linkType: nextType, target: nextTarget });
                }}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="page">Página Interna do CMS</option>
                <option value="external">Link Externo (https://, mailto:, tel:)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {editing.linkType === 'page' ? 'Página de Destino' : 'URL Externa'}
              </label>
              {editing.linkType === 'page' && pages.length > 0 ? (
                <select
                  value={editing.target}
                  onChange={(e) => setEditing({ ...editing, target: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                >
                  {pages.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title} (/{p.slug})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={editing.target}
                  onChange={(e) => setEditing({ ...editing, target: e.target.value })}
                  placeholder={editing.linkType === 'page' ? 'home' : 'https://... ou mailto:...'}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Item Pai (Submenu opcional)
              </label>
              <select
                value={editing.parentId}
                onChange={(e) => setEditing({ ...editing, parentId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
              >
                <option value="">Nenhum (Nível principal)</option>
                {potentialParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    Submenu de: {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={editing.visible}
                onChange={(e) => setEditing({ ...editing, visible: e.target.checked })}
              />
              Visível no site público
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={editing.openInNewTab}
                onChange={(e) => setEditing({ ...editing, openInNewTab: e.target.checked })}
              />
              Abrir em nova aba (links externos)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] rounded-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar Item'}
            </button>
          </div>
        </form>
      )}

      {renderLocationTable('header', 'Menu Principal (Cabeçalho)')}
      {renderLocationTable('footer', 'Menu Institucional (Rodapé)')}
    </div>
  );
};
