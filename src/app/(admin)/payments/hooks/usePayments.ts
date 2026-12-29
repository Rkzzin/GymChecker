import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { monthRange, todayISO } from '@/lib/dates';
import { errorMessage } from '@/lib/format';
import { Payment } from '../types';

export function usePayments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const today = todayISO();
  const [monthFilter, setMonthFilter] = useState(Number(today.slice(5, 7)));
  const [yearFilter, setYearFilter] = useState(Number(today.slice(0, 4)));

  // Só o mês escolhido vem do servidor (payment_date é date: compara como texto).
  const fetchPayments = useCallback(async () => {
    setLoading(true);
    const { start, end } = monthRange(yearFilter, monthFilter);
    const { data, error } = await supabase
      .from('payment')
      .select('id, amount, payment_date, method, notes, customer (name)')
      .gte('payment_date', start)
      .lt('payment_date', end)
      .order('payment_date', { ascending: false });
    setLoading(false);
    if (error) { setError(`Não foi possível carregar os pagamentos: ${errorMessage(error)}`); return; }
    setError('');
    setPayments(((data ?? []) as unknown as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) })));
  }, [monthFilter, yearFilter]);

  const updatePayment = async (id: string, updates: Partial<Omit<Payment, 'customer'>>) => {
    const { error } = await supabase
      .from('payment')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw new Error(errorMessage(error));
    await fetchPayments();
  };

  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  return {
    payments,
    loading,
    error,
    monthFilter,
    setMonthFilter,
    yearFilter,
    setYearFilter,
    refreshPayments: fetchPayments,
    updatePayment,
  };
}
