import React, { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { addAdminUser, removeAdminUser } from '../../services/cmsService';
import { AdminUser } from '../../types/cms';

export const AdminsPanel: React.FC<{
  admins: AdminUser[];
  currentUid: string;
  currentEmail?: string | null;
  loadError?: string | null;
}> = ({ admins, currentUid, currentEmail, loadError }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'editor'>('editor');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !name.trim()) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await addAdminUser({ uid: '', email, name, role }, currentUid);
      setEmail('');
      setName('');
      setNotice(
        'Administrador registrado na tabela admins. Crie a senha dele em Supabase → Authentication → Users (com Auto Confirm) para liberar o acesso.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível adicionar o administrador.');
    } finally {
      setSaving(false);
    }
  };

  const normalizedCurrentEmail = (currentEmail || '').trim().toLowerCase();
  const displayError = error || loadError;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-stone-900">Administradores & Equipe</h2>
        <p className="text-xs text-stone-500">
          O acesso ao painel CMS é controlado exclusivamente pelos registros da tabela <code className="font-mono">admins</code> no banco de dados.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {displayError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 space-y-1">
          <p>{displayError}</p>
          {displayError.toLowerCase().includes('permission denied') && (
            <p className="text-[11px] text-rose-800">
              Execute novamente o arquivo <code className="font-mono">supabase/schema.sql</code> no SQL Editor do Supabase para liberar as permissões (<code className="font-mono">GRANT</code>) da tabela <code className="font-mono">admins</code>.
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="bg-white border border-stone-200 rounded-xl p-6 space-y-4"
      >
        <h3 className="text-sm font-semibold text-stone-900">Autorizar Novo Gestor no Banco</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Nome completo"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg md:col-span-2"
          />
          <input
            type="email"
            required
            placeholder="E-mail de acesso"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'editor')}
              className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white flex-1"
            >
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-[#4A1D51] rounded-lg disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600">
                <th className="py-3 px-4">Nome</th>
                <th className="py-3 px-4">E-mail</th>
                <th className="py-3 px-4">Papel</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-xs text-stone-500">
                    Nenhum administrador listado na tabela ainda.
                  </td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const isSelf =
                    adm.id === currentUid ||
                    (normalizedCurrentEmail !== '' &&
                      adm.email.trim().toLowerCase() === normalizedCurrentEmail);
                  return (
                    <tr key={adm.id} className={isSelf ? 'bg-stone-50/50' : ''}>
                      <td className="py-3 px-4 font-medium text-stone-900">
                        {adm.name}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-normal text-stone-500">
                            (Você)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-stone-600">{adm.email}</td>
                      <td className="py-3 px-4 text-xs capitalize text-stone-700">
                        <span className="inline-flex items-center gap-1">
                          {adm.role === 'admin' && (
                            <ShieldCheck className="w-3.5 h-3.5 text-[#4A1D51]" />
                          )}
                          {adm.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isSelf ? (
                          <span className="text-xs text-stone-400">Sessão atual</span>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              setError(null);
                              try {
                                await removeAdminUser(adm.id);
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Não foi possível remover o administrador.'
                                );
                              }
                            }}
                            className="p-1.5 text-rose-700 border border-rose-200 rounded hover:bg-rose-50"
                            aria-label="Remover acesso"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
