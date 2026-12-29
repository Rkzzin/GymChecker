import React from 'react';
import { useFormClasses } from '@/components/Modal';
import type { View } from '../types';

interface MembersToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  view: View;
  onViewChange: (view: View) => void;
  onOpenCreate: () => void;
  total: number;
}

export function MembersToolbar({ search, onSearchChange, view, onViewChange, onOpenCreate, total }: MembersToolbarProps) {
  const { darkMode, card } = useFormClasses();
  const inputClass = darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-900';
  const outline = darkMode ? 'border-gray-700 hover:bg-gray-800' : 'border-gray-300 hover:bg-gray-100';

  return (
    <div className={`mb-4 p-4 rounded-xl shadow-sm border flex flex-col sm:flex-row justify-between items-center gap-4 ${card}`}>
      <div className="relative w-full sm:w-1/3">
        <input
          type="search"
          placeholder="Buscar aluna..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className={`w-full h-10 pl-10 pr-4 rounded-lg border text-sm focus:ring-2 focus:ring-orange-500 outline-none ${inputClass}`}
        />
        <span className="absolute left-3 top-2.5 opacity-50">🔍</span>
      </div>

      <div className="flex items-center gap-3 w-full sm:w-auto">
        <span className="text-xs opacity-60 whitespace-nowrap">{total} {view === 'active' ? 'ativas' : 'arquivadas'}</span>
        <button
          onClick={() => onViewChange(view === 'active' ? 'archived' : 'active')}
          className={`flex-1 sm:flex-none h-10 px-4 rounded-lg text-sm font-medium border ${outline}`}
        >
          {view === 'active' ? 'Ver arquivadas' : 'Ver ativas'}
        </button>
        <button
          onClick={onOpenCreate}
          className="flex-1 sm:flex-none h-10 px-6 rounded-lg text-sm font-bold bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-500/20"
        >
          + Nova aluna
        </button>
      </div>
    </div>
  );
}
