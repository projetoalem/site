import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { deleteMenuItem, saveMenuItem } from '../../services/cmsService';
import { CmsPage, MenuItem, MenuLinkType, MenuLocation } from '../../types/cms';
import { useModalA11y } from '../../utils/useModalA11y';

interface MenuManagerPanelProps {
  menus: MenuItem[];
  pages: CmsPage[];
  uid: string;
}

export const MenuManagerPanel: React.FC<MenuManagerPanelProps> = ({ menus, pages, uid }) => {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingParentDelete, setPendingParentDelete] = useState<{
    item: MenuItem;
    children: MenuItem[];
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useModalA11y(Boolean(editing), () => {
    if (!saving) setEditing(null);
  });

  useModalA11y(Boolean(pendingParentDelete), () => {
    if (!deleting) setPendingParentDelete(null);
  });

  const getNextOrderForGroup = (location: MenuLocation, parentId: string): number => {
    const siblings = menus.filter(
      (m) => m.location === location && (parentId ? m.parentId === parentId : !m.parentId)
    );
    return siblings.length + 1;
  };

  const startNew = (location: MenuLocation = 'header') => {
    setIsNew(true);
    setConfirmDeleteId(null);
    setNotice(null);
    setError(null);
    setEditing({
      id: '',
      label: '',
      location,
      linkType: 'page',
      target: pages[0]?.slug || 'home',
      order: getNextOrderForGroup(location, ''),
      parentId: '',
      visible: true,
      openInNewTab: false,
    });
  };

  const startEdit = (item: MenuItem) => {
    setIsNew(false);
    setConfirmDeleteId(null);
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
      setNotice(isNew ? 'Menu adicionado com sucesso.' : 'Menu atualizado com sucesso.');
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

  const handleMoveOrder = async (
    groupItems: MenuItem[],
    indexInGroup: number,
    direction: -1 | 1
  ) => {
    const targetIdx = indexInGroup + direction;
    if (reordering || targetIdx < 0 || targetIdx >= groupItems.length) return;

    const reordered = [...groupItems];
    const [moved] = reordered.splice(indexInGroup, 1);
    reordered.splice(targetIdx, 0, moved);

    const normalized = reordered.map((m, idx) => ({ ...m, order: idx + 1 }));
    const updates = normalized.filter((item, idx) => item.order !== reordered[idx].order);

    if (updates.length === 0) return;

    setReordering(true);
    setError(null);
    setNotice(null);
    try {
      await Promise.all(updates.map((item) => saveMenuItem(item, uid, false)));
      setEditing((prev) => {
        if (!prev) return prev;
        const match = normalized.find((u) => u.id === prev.id);
        return match ? { ...prev, order: match.order } : prev;
      });
      setNotice('Ordem do menu atualizada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível reordenar o menu.');
    } finally {
      setReordering(false);
    }
  };

  const requestDelete = (item: MenuItem) => {
    const children = menus
      .filter((m) => m.parentId === item.id)
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));

    setError(null);
    if (children.length > 0) {
      setConfirmDeleteId(null);
      setPendingParentDelete({ item, children });
      return;
    }
    setConfirmDeleteId(item.id);
  };

  const handleDelete = async (id: string) => {
    setDeleting(true);
    setError(null);
    try {
      await deleteMenuItem(id);
      setConfirmDeleteId(null);
      setNotice('Item removido do menu.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível remover o item.');
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmParentAndChildrenDelete = async () => {
    if (!pendingParentDelete) return;
    const { item, children } = pendingParentDelete;
    setDeleting(true);
    setError(null);
    try {
      await Promise.all([
        deleteMenuItem(item.id),
        ...children.map((child) => deleteMenuItem(child.id)),
      ]);
      setPendingParentDelete(null);
      setNotice(
        `Menu "${item.label}" e ${children.length} ${
          children.length === 1 ? 'submenu vinculado removidos' : 'submenus vinculados removidos'
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir o menu e os submenus vinculados.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handlePromoteChildrenAndDeleteParent = async () => {
    if (!pendingParentDelete) return;
    const { item, children } = pendingParentDelete;
    setDeleting(true);
    setError(null);
    try {
      const existingTopCount = menus.filter(
        (m) => m.location === item.location && !m.parentId && m.id !== item.id
      ).length;
      await Promise.all(
        children.map((child, idx) =>
          saveMenuItem(
            {
              ...child,
              parentId: '',
              order: existingTopCount + idx + 1,
            },
            uid,
            false
          )
        )
      );
      await deleteMenuItem(item.id);
      setPendingParentDelete(null);
      setNotice(
        `Menu "${item.label}" removido. ${children.length} ${
          children.length === 1 ? 'submenu foi movido' : 'submenus foram movidos'
        } para o nível principal.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível desvincular os submenus e excluir o item.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const editingChildrenCount = useMemo(() => {
    if (!editing || isNew || !editing.id) return 0;
    return menus.filter((m) => m.parentId === editing.id).length;
  }, [editing, isNew, menus]);

  const potentialParents = editing
    ? menus.filter(
        (m) => m.location === editing.location && !m.parentId && m.id !== editing.id
      )
    : [];

  const renderLocationTable = (location: MenuLocation, title: string) => {
    const list = menus
      .filter((m) => m.location === location)
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));

    const parentMap = new Map(list.map((m) => [m.id, m.label]));
    const topLevelItems = list.filter((m) => !m.parentId || !parentMap.has(m.parentId));

    interface MenuDisplayRow {
      item: MenuItem;
      isSubmenu: boolean;
      groupItems: MenuItem[];
      indexInGroup: number;
    }

    const rows: MenuDisplayRow[] = [];
    topLevelItems.forEach((parent, parentIdx) => {
      rows.push({
        item: parent,
        isSubmenu: false,
        groupItems: topLevelItems,
        indexInGroup: parentIdx,
      });
      const children = list.filter((m) => m.parentId === parent.id);
      children.forEach((child, childIdx) => {
        rows.push({
          item: child,
          isSubmenu: true,
          groupItems: children,
          indexInGroup: childIdx,
        });
      });
    });

    return (
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 bg-stone-50">
          <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
          <p className="text-xs text-stone-500">
            {list.length} itens configurados · Submenus agrupados abaixo do item pai · Use as setas para reordenar
            {location === 'header'
              ? ' · Itens além da largura da tela vão automaticamente para "Mais ▾"'
              : ''}
          </p>
        </div>

        {list.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500">
            Nenhum item cadastrado neste menu. Clique em &quot;Adicionar Menu&quot; acima para criar.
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
                {rows.map(({ item, isSubmenu, groupItems, indexInGroup }) => (
                  <tr
                    key={item.id}
                    className={
                      isSubmenu
                        ? 'bg-stone-50/50 hover:bg-stone-100/60'
                        : 'hover:bg-stone-50/70'
                    }
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className={`inline-flex items-center gap-1 ${isSubmenu ? 'pl-4' : ''}`}>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(groupItems, indexInGroup, -1)}
                          disabled={reordering || indexInGroup === 0}
                          className="p-1.5 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                          title={isSubmenu ? 'Mover submenu para cima' : 'Mover item principal para cima'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveOrder(groupItems, indexInGroup, 1)}
                          disabled={reordering || indexInGroup === groupItems.length - 1}
                          className="p-1.5 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-30"
                          title={isSubmenu ? 'Mover submenu para baixo' : 'Mover item principal para baixo'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <span className="ml-1.5 font-mono-tabular text-xs text-stone-500">
                          {item.order}
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-4 font-medium ${
                        isSubmenu ? 'pl-8 text-stone-700' : 'text-stone-900'
                      }`}
                    >
                      {isSubmenu ? `↳ ${item.label}` : item.label}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-stone-500">
                      {item.parentId && parentMap.has(item.parentId)
                        ? `Submenu de ${parentMap.get(item.parentId)}`
                        : 'Principal'}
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
                            disabled={deleting}
                            onClick={() => handleDelete(item.id)}
                            className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 rounded disabled:opacity-50"
                          >
                            {deleting ? 'Excluindo...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-stone-600 border border-stone-200 rounded disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => requestDelete(item)}
                          className="px-2 py-1 text-xs font-medium text-rose-700 border border-rose-200 rounded hover:bg-rose-50"
                          title="Excluir item do menu"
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">Gestor de Menus Dinâmicos</h2>
          <p className="text-xs text-stone-500">
            Configure os itens, submenus e ordenação do cabeçalho e do rodapé do site público.
          </p>
        </div>
        <button
          type="button"
          onClick={() => startNew('header')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg whitespace-nowrap shrink-0 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Adicionar Menu
        </button>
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

      {renderLocationTable('header', 'Menu Principal (Cabeçalho)')}
      {renderLocationTable('footer', 'Menu Institucional (Rodapé)')}

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-editor-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setEditing(null);
          }}
        >
          <form
            onSubmit={handleSave}
            className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 id="menu-editor-modal-title" className="text-base font-semibold text-stone-900">
                  {isNew ? 'Adicionar Menu' : `Editar Menu: ${editing.label}`}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Defina o rótulo, o local de exibição (cabeçalho ou rodapé) e o destino do link.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="p-1.5 text-stone-500 hover:bg-stone-100 rounded-lg"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Rótulo do Menu
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  autoFocus
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  placeholder="Ex.: O Projeto"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Local de Exibição
                </label>
                <select
                  value={editing.location}
                  disabled={editingChildrenCount > 0}
                  onChange={(e) => {
                    const nextLocation = e.target.value as MenuLocation;
                    setEditing({
                      ...editing,
                      location: nextLocation,
                      parentId: '',
                      order: isNew ? getNextOrderForGroup(nextLocation, '') : editing.order,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white disabled:bg-stone-100 disabled:text-stone-500"
                >
                  <option value="header">Cabeçalho (Header)</option>
                  <option value="footer">Rodapé (Footer)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tipo de Destino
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
                  Hierarquia (Submenu opcional)
                </label>
                <select
                  value={editing.parentId}
                  disabled={editingChildrenCount > 0}
                  onChange={(e) => {
                    const nextParentId = e.target.value;
                    setEditing({
                      ...editing,
                      parentId: nextParentId,
                      order: isNew
                        ? getNextOrderForGroup(editing.location, nextParentId)
                        : editing.order,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white disabled:bg-stone-100 disabled:text-stone-500"
                >
                  <option value="">Nenhum (Nível principal)</option>
                  {potentialParents.map((p) => (
                    <option key={p.id} value={p.id}>
                      Submenu de: {p.label}
                    </option>
                  ))}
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
            </div>

            {editingChildrenCount > 0 && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Este menu possui {editingChildrenCount}{' '}
                {editingChildrenCount === 1 ? 'submenu vinculado' : 'submenus vinculados'}. Por segurança, o local de exibição e a hierarquia ficam bloqueados enquanto houver submenus abaixo dele.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-6 pt-1">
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

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] hover:opacity-90 rounded-lg disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : isNew ? 'Adicionar Menu' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingParentDelete && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-parent-menu-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setPendingParentDelete(null);
          }}
        >
          <div className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 flex-1">
                <h3
                  id="delete-parent-menu-title"
                  className="text-base font-semibold text-stone-900"
                >
                  Atenção: este menu possui submenus vinculados
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Ao excluir o menu principal{' '}
                  <strong className="text-stone-900">&quot;{pendingParentDelete.item.label}&quot;</strong>,{' '}
                  {pendingParentDelete.children.length === 1
                    ? 'o submenu abaixo dele também será excluído permanentemente:'
                    : `todos os ${pendingParentDelete.children.length} submenus abaixo dele também serão excluídos permanentemente:`}
                </p>
              </div>
            </div>

            <ul className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1.5 max-h-40 overflow-y-auto text-xs">
              {pendingParentDelete.children.map((child) => (
                <li
                  key={child.id}
                  className="flex items-center justify-between gap-2 text-stone-700"
                >
                  <span className="font-medium">↳ {child.label}</span>
                  <span className="font-mono-tabular text-[11px] text-stone-500">
                    {child.linkType === 'page' ? `/${child.target}` : child.target}
                  </span>
                </li>
              ))}
            </ul>

            <p className="text-[11px] text-stone-500">
              Se preferir manter esses links no site, escolha desvincular os submenus para o nível principal antes de excluir o item pai.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingParentDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handlePromoteChildrenAndDeleteParent}
                className="px-3.5 py-2 text-xs font-semibold text-stone-800 border border-stone-300 bg-white hover:bg-stone-50 rounded-lg disabled:opacity-50"
              >
                Manter submenus no principal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmParentAndChildrenDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
              >
                {deleting
                  ? 'Excluindo...'
                  : `Excluir tudo (${pendingParentDelete.children.length + 1})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
