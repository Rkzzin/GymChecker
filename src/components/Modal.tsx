'use client';

import React from 'react';
import { useTheme } from './ThemeProvider';

/** Casca comum dos modais (mesmo visual dos modais antigos). */
export function Modal({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  const { darkMode } = useTheme();
  const cardClass = darkMode ? 'bg-gray-900 border-gray-800 text-gray-100' : 'bg-white border-gray-200 text-gray-900';
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
      <div className={`rounded-xl shadow-2xl w-full max-w-md max-h-[95vh] overflow-y-auto p-6 border ${cardClass} animate-in fade-in zoom-in duration-200`}>
        <h2 className="text-xl font-bold">{title}</h2>
        {subtitle && <div className="text-sm opacity-70 mt-1">{subtitle}</div>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

/** Classes reutilizadas pelos formulários. */
export function useFormClasses() {
  const { darkMode } = useTheme();
  return {
    darkMode,
    input: `w-full border p-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 ${darkMode ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'}`,
    label: 'block text-xs font-bold uppercase mb-1 opacity-70',
    secondary: `flex-1 py-2.5 rounded-lg font-medium transition-colors ${darkMode ? 'bg-gray-800 hover:bg-gray-700 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-600'}`,
    card: darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200',
  };
}
