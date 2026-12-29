'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { InlineAlert } from '@/components/Feedback';
import { useFormClasses } from '@/components/Modal';
import { todayISO } from '@/lib/dates';
import { errorMessage, formatCurrency } from '@/lib/format';

/** Uma linha da view `dashboard_monthly`. */
interface MonthRow {
  month: string; // 'YYYY-MM-01'
  revenue: number;
  payments: number;
  active_members: number;
  new_members: number;
  lost_members: number;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const label = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1];

export default function Dashboard() {
  const { darkMode, card } = useFormClasses();
  const [rows, setRows] = useState<MonthRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const currentYear = Number(todayISO().slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [showRevenue, setShowRevenue] = useState(true);

  useEffect(() => {
    supabase
      .from('dashboard_monthly')
      .select('*')
      .order('month')
      .then(({ data, error }) => {
        setLoading(false);
        if (error) { setError(`Não foi possível carregar o dashboard: ${errorMessage(error)}`); return; }
        setRows(((data ?? []) as MonthRow[]).map((r) => ({
          ...r,
          revenue: Number(r.revenue), payments: Number(r.payments), active_members: Number(r.active_members),
          new_members: Number(r.new_members), lost_members: Number(r.lost_members),
        })));
      });
  }, []);

  const years = useMemo(() => Array.from(new Set(rows.map((r) => Number(r.month.slice(0, 4))))).sort(), [rows]);
  const data = useMemo(
    () => rows.filter((r) => r.month.startsWith(String(year))).map((r) => ({ ...r, label: label(r.month) })),
    [rows, year],
  );

  const revenue = data.reduce((s, r) => s + r.revenue, 0);
  const sales = data.reduce((s, r) => s + r.payments, 0);
  const last = data[data.length - 1];
  const axis = darkMode ? '#9ca3af' : '#6b7280';
  const grid = darkMode ? '#1f2937' : '#e5e7eb';
  const tooltipStyle = { backgroundColor: darkMode ? '#111827' : '#fff', border: `1px solid ${grid}` };

  const kpis = [
    { title: `Receita ${year}`, value: showRevenue ? formatCurrency(revenue) : '••••' },
    { title: 'Ticket médio', value: showRevenue ? formatCurrency(sales ? revenue / sales : 0) : '••••' },
    { title: last ? `Ativas em ${label(last.month)}` : 'Ativas', value: String(last?.active_members ?? 0) },
    { title: last ? `Entradas / saídas em ${label(last.month)}` : 'Entradas / saídas', value: `${last?.new_members ?? 0} / ${last?.lost_members ?? 0}` },
  ];

  return (
    <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">Visão geral</h2>
          <p className="text-sm mt-1 opacity-60">Receita, alunas ativas, entradas e saídas por mês.</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={`h-10 px-3 rounded-md border text-sm ${card}`}>
            {(years.length ? years : [currentYear]).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => setShowRevenue((v) => !v)} className={`h-10 px-4 rounded-md text-sm font-medium border ${card}`}>
            {showRevenue ? 'Ocultar valores' : 'Mostrar valores'}
          </button>
        </div>
      </div>

      {error && <div className="mb-4"><InlineAlert>{error}</InlineAlert></div>}

      {loading ? (
        <div className="text-center py-20 opacity-50">Carregando...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {kpis.map((k) => (
              <div key={k.title} className={`rounded-xl border p-4 ${card}`}>
                <div className="text-xs uppercase font-semibold opacity-60">{k.title}</div>
                <div className="text-2xl font-bold mt-1">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className={`rounded-xl border p-5 ${card}`}>
              <h3 className="font-semibold mb-4">Receita por mês</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={data}>
                    <CartesianGrid stroke={grid} vertical={false} />
                    <XAxis dataKey="label" stroke={axis} />
                    <YAxis stroke={axis} hide={!showRevenue} />
                    {showRevenue && <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(Number(v))} />}
                    <Bar dataKey="revenue" name="Receita" fill="#ea580c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className={`rounded-xl border p-5 ${card}`}>
              <h3 className="font-semibold mb-4">Alunas ativas por mês</h3>
              <div className="h-64">
                <ResponsiveContainer>
                  <LineChart data={data}>
                    <CartesianGrid stroke={grid} vertical={false} />
                    <XAxis dataKey="label" stroke={axis} />
                    <YAxis stroke={axis} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="active_members" name="Ativas" stroke="#2563eb" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className={`rounded-xl border p-5 lg:col-span-2 ${card}`}>
              <h3 className="font-semibold mb-1">Entradas e saídas</h3>
              <p className="text-xs opacity-60 mb-4">Entrada = primeira matrícula no mês. Saída = última matrícula venceu no mês e ela não voltou.</p>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={data}>
                    <CartesianGrid stroke={grid} vertical={false} />
                    <XAxis dataKey="label" stroke={axis} />
                    <YAxis stroke={axis} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    <Bar dataKey="new_members" name="Entradas" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lost_members" name="Saídas" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
