import React from 'react';
import { ConfirmButton } from '@/components/Feedback';
import { useFormClasses } from '@/components/Modal';
import { formatDateBR } from '@/lib/dates';
import { formatCurrency } from '@/lib/format';
import type { Member, Membership } from '../types';

interface MembersListProps {
  members: Member[];
  history: Record<string, Membership[]>;
  loadingId: string | null;
  onToggle: (id: string) => void;
  onEdit: (membership: Membership, memberName: string) => void;
  onDelete: (membership: Membership) => Promise<void>;
}

export function MembersList({ members, history, loadingId, onToggle, onEdit, onDelete }: MembersListProps) {
  const { darkMode, card } = useFormClasses();

  if (members.length === 0) {
    return <div className={`p-8 text-center opacity-50 rounded-xl border ${card}`}>Nenhuma aluna encontrada com este nome.</div>;
  }

  return (
    <div className="space-y-3">
      {members.map((member) => {
        const items = history[member.id];
        const open = Boolean(items);
        return (
          <div key={member.id} className={`rounded-xl shadow-sm border overflow-hidden ${card}`}>
            <div className={`p-3 sm:p-4 flex justify-between items-center ${darkMode ? 'bg-gray-800/30' : 'bg-gray-50'}`}>
              <h3 className="font-semibold">{member.name}</h3>
              <button
                className={`px-4 py-2 rounded-lg text-sm font-medium ${open
                  ? (darkMode ? 'bg-gray-800 text-white hover:bg-gray-700' : 'bg-gray-200 text-gray-800 hover:bg-gray-300')
                  : 'bg-orange-600 text-white hover:bg-orange-700'}`}
                onClick={() => onToggle(member.id)}
                disabled={loadingId === member.id}
              >
                {loadingId === member.id ? 'Carregando...' : open ? 'Fechar' : 'Ver histórico'}
              </button>
            </div>

            {open && (
              <div className="overflow-x-auto border-t border-gray-100 dark:border-gray-800">
                <table className="w-full text-sm">
                  <thead className={darkMode ? 'bg-gray-800/50 text-gray-400' : 'bg-gray-100 text-gray-600'}>
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Plano</th>
                      <th className="px-4 py-2 text-left font-semibold">Início</th>
                      <th className="px-4 py-2 text-left font-semibold">Vencimento</th>
                      <th className="px-4 py-2 text-left font-semibold">Pago</th>
                      <th className="px-4 py-2 text-center font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {items.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-6 text-center opacity-50 italic">Nenhuma matrícula.</td></tr>
                    ) : items.map((ms) => (
                      <tr key={ms.id}>
                        <td className="px-4 py-2">{ms.planName}</td>
                        <td className="px-4 py-2 opacity-80">{formatDateBR(ms.startDate)}</td>
                        <td className="px-4 py-2 font-medium">{formatDateBR(ms.endDate)}</td>
                        <td className="px-4 py-2 opacity-80">{ms.paidAmount === null ? '—' : formatCurrency(ms.paidAmount)}</td>
                        <td className="px-4 py-2">
                          <div className="flex justify-center items-center gap-2">
                            <button onClick={() => onEdit(ms, member.name)} className="text-gray-400 hover:text-blue-500 p-1" title="Editar datas">✏️</button>
                            <ConfirmButton
                              label="🗑️"
                              question="Apagar matrícula e o pagamento dela?"
                              confirmLabel="Apagar"
                              danger
                              onConfirm={() => onDelete(ms)}
                              className="text-gray-400 hover:text-red-500 p-1"
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
