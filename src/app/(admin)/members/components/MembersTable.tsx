import React from 'react';
import { ConfirmButton } from '@/components/Feedback';
import { useFormClasses } from '@/components/Modal';
import { formatDateBR } from '@/lib/dates';
import { DUE_STATUS } from '@/lib/format';
import type { MemberRow, SortField, View } from '../types';

interface MembersTableProps {
  members: MemberRow[];
  loading: boolean;
  sort: { field: SortField; ascending: boolean };
  onSort: (field: SortField) => void;
  onEdit: (member: MemberRow) => void;
  onRenew: (member: MemberRow) => void;
  onArchive: (member: MemberRow, archived: boolean) => Promise<void>;
  view: View;
}

function daysText(days: number | null): string {
  if (days === null) return '';
  if (days === 0) return 'vence hoje';
  if (days === 1) return 'vence amanhã';
  if (days > 0) return `em ${days} dias`;
  return days === -1 ? 'venceu ontem' : `venceu há ${-days} dias`;
}

export function MembersTable({ members, loading, sort, onSort, onEdit, onRenew, onArchive, view }: MembersTableProps) {
  const { darkMode, card } = useFormClasses();
  const headerClass = darkMode ? 'bg-gray-800/50 border-gray-800 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-700';
  const arrow = (field: SortField) => (sort.field === field ? (sort.ascending ? ' ↓' : ' ↑') : '');

  return (
    <div className={`rounded-xl shadow-sm border overflow-x-auto ${card}`}>
      <table className="w-full text-sm">
        <thead className={`border-b ${headerClass}`}>
          <tr>
            <th onClick={() => onSort('name')} className="px-4 sm:px-6 py-3 text-left font-semibold cursor-pointer hover:text-orange-500">
              Aluna{arrow('name')}
            </th>
            <th className="px-4 sm:px-6 py-3 text-left font-semibold hidden md:table-cell">Plano</th>
            <th onClick={() => onSort('end_date')} className="px-4 sm:px-6 py-3 text-left font-semibold cursor-pointer hover:text-orange-500">
              Vencimento{arrow('end_date')}
            </th>
            <th className="px-4 sm:px-6 py-3 text-center font-semibold">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
          {loading && members.length === 0 ? (
            <tr><td colSpan={4} className="p-8 text-center text-gray-500">Carregando...</td></tr>
          ) : members.length === 0 ? (
            <tr><td colSpan={4} className="p-8 text-center text-gray-500">Nenhuma aluna encontrada.</td></tr>
          ) : members.map((m) => {
            const status = DUE_STATUS[m.due_status];
            const rowTint = status.urgent ? (darkMode ? 'bg-red-950/30' : 'bg-red-50/60') : '';
            return (
              <tr key={m.id} className={`group ${rowTint} ${darkMode ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50'} transition-colors ${loading ? 'opacity-60' : ''}`}>
                <td className="px-4 sm:px-6 py-3">
                  <button onClick={() => onEdit(m)} className="font-semibold text-base text-left hover:text-orange-500" title="Editar dados">
                    {m.name}
                  </button>
                  <div className={`text-xs mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    {m.phone || <span className="text-amber-600 dark:text-amber-400">Sem telefone</span>}
                    {m.email ? ` • ${m.email}` : ''}
                  </div>
                  {m.notes && <div className="mt-1 text-xs italic opacity-60">📝 {m.notes}</div>}
                </td>
                <td className="px-4 sm:px-6 py-3 hidden md:table-cell">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${darkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-800'}`}>
                    {m.plan_name || 'Sem plano'}
                  </span>
                </td>
                <td className="px-4 sm:px-6 py-3">
                  <div className={`font-medium ${status.urgent ? 'text-red-600 dark:text-red-400' : ''}`}>{formatDateBR(m.end_date)}</div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${status.badge}`}>{status.label}</span>
                    <span className="text-[11px] opacity-60">{daysText(m.days_left)}</span>
                  </div>
                </td>
                <td className="px-4 sm:px-6 py-3">
                  <div className="flex flex-wrap justify-center items-center gap-2">
                    {view === 'active' && (
                      <button
                        onClick={() => onRenew(m)}
                        className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-md text-xs font-bold shadow-sm"
                      >
                        RENOVAR
                      </button>
                    )}
                    <ConfirmButton
                      label={view === 'active' ? 'Arquivar' : 'Restaurar'}
                      question={view === 'active' ? 'Arquivar?' : 'Restaurar?'}
                      onConfirm={() => onArchive(m, view === 'active')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border ${darkMode ? 'border-gray-700 hover:bg-gray-800 text-gray-400' : 'border-gray-300 hover:bg-gray-100 text-gray-600'}`}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
