export type DueStatus = 'em_dia' | 'vencendo' | 'vencida' | 'inativa' | 'sem_matricula';

/** Como cada status da view `member_overview` aparece na lista. */
export const DUE_STATUS: Record<DueStatus, { label: string; urgent: boolean; badge: string }> = {
  em_dia: { label: 'Em dia', urgent: false, badge: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
  vencendo: { label: 'Vence em breve', urgent: true, badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  vencida: { label: 'Vencida', urgent: true, badge: 'bg-red-600 text-white' },
  inativa: { label: 'Inativa', urgent: false, badge: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-400' },
  sem_matricula: { label: 'Sem matrícula', urgent: false, badge: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-500' },
};

export const PAYMENT_METHODS = [
  { value: 'pix', label: 'Pix' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'transferencia', label: 'Transferência' },
] as const;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCurrency(value: number | string | null | undefined): string {
  return brl.format(Number(value ?? 0));
}

/** '99,90' ou '99.90' → 99.9. Vazio, inválido ou negativo → null. */
export function parseMoney(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'));
  if (input.trim() === '' || !Number.isFinite(n) || n < 0) return null;
  return n;
}

/** Escapa % _ e \ para usar o texto da busca dentro de um ilike. */
export function escapeLike(term: string): string {
  return term.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Mensagem legível para mostrar na tela a partir de qualquer erro. */
export function errorMessage(err: unknown): string {
  const message =
    err instanceof Error ? err.message
    : typeof err === 'object' && err !== null && 'message' in err ? String((err as { message: unknown }).message)
    : '';
  if (!message) return 'Algo deu errado. Tente de novo.';
  if (/permission denied|JWT|not authenticated/i.test(message)) return 'Sua sessão expirou. Entre de novo.';
  return message;
}
