'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useTheme } from './ThemeProvider';

const LINKS = [
  { href: '/members', label: 'Membros' },
  { href: '/memberships', label: 'Matrículas' },
  { href: '/payments', label: 'Financeiro' },
  { href: '/plans', label: 'Planos' },
  { href: '/dashboard', label: 'Dashboard' },
];

export function AppHeader() {
  const { darkMode, toggleDarkMode } = useTheme();
  const pathname = usePathname();
  const router = useRouter();

  const headerClass = darkMode ? 'bg-black border-gray-800' : 'bg-white border-gray-200';
  const linkInactive = darkMode ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-gray-900';
  const buttonClass = darkMode ? 'bg-gray-800 hover:bg-gray-700 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-600';

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace('/');
    router.refresh();
  };

  return (
    <header className={`sticky top-0 z-30 border-b ${headerClass} backdrop-blur-md bg-opacity-95`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap gap-3 justify-between items-center">
        <h1 className="text-xl font-bold tracking-tight select-none">
          <span className="text-orange-500">RLFITNESS</span>
          <span className={`${darkMode ? 'text-white' : 'text-gray-900'} mx-1`}>|</span>
          <span className={darkMode ? 'text-gray-200' : 'text-gray-800'}>EVOLUTION</span>
        </h1>

        <nav className="flex flex-wrap gap-x-6 gap-y-1 order-3 md:order-none w-full md:w-auto">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`text-sm transition-colors ${pathname === href ? 'text-orange-500 font-semibold' : `font-medium ${linkInactive}`}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={toggleDarkMode} className={`p-2 rounded-full transition-colors ${buttonClass}`} title="Tema claro/escuro">
            {darkMode ? '☀' : '☾'}
          </button>
          <button onClick={signOut} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${buttonClass}`}>
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
