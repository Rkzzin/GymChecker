// Datas do banco chegam como 'YYYY-MM-DD'. Tratar como texto evita o bug clássico
// de `new Date('2026-12-21')` virar 20/12 no fuso de Brasília.

const TIME_ZONE = 'America/Sao_Paulo';

export function formatDateBR(iso: string | null | undefined): string {
  if (!iso) return '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Hoje no fuso da academia, como 'YYYY-MM-DD'. */
export function todayISO(now: Date = new Date()): string {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Intervalo [start, end) de um mês, para filtrar `payment_date`. */
export function monthRange(year: number, month: number): { start: string; end: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return { start: `${year}-${pad(month)}-01`, end: `${next.y}-${pad(next.m)}-01` };
}
