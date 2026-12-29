'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errorMessage, escapeLike } from '@/lib/format';
import type { Member, Membership } from '../types';

const LIST_LIMIT = 50;

export function useMemberships() {
  const [members, setMembers] = useState<Member[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  // Histórico carregado sob demanda, por aluna.
  const [history, setHistory] = useState<Record<string, Membership[]>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const fetchMembers = useCallback(async (term: string) => {
    let query = supabase.from('customer').select('id, name', { count: 'exact' }).order('name').limit(LIST_LIMIT);
    const like = escapeLike(term);
    if (like) query = query.ilike('name', `%${like}%`);
    const { data, error, count } = await query;
    if (error) { setError(errorMessage(error)); return; }
    setMembers(data ?? []);
    setTotalMembers(count ?? 0);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => fetchMembers(search), 300);
    return () => clearTimeout(t);
  }, [search, fetchMembers]);

  const loadHistory = useCallback(async (memberId: string) => {
    setLoadingId(memberId);
    const { data, error } = await supabase
      .from('subscription')
      .select('id, customer_id, start_date, end_date, plan (name, price), payment (amount)')
      .eq('customer_id', memberId)
      .order('end_date', { ascending: false });
    setLoadingId(null);
    if (error) { setError(errorMessage(error)); return; }
    type Row = {
      id: string; customer_id: string; start_date: string; end_date: string;
      plan: { name: string; price: number } | null; payment: { amount: number }[] | null;
    };
    const rows = (data ?? []) as unknown as Row[];
    setHistory((prev) => ({
      ...prev,
      [memberId]: rows.map((s) => ({
        id: s.id,
        memberId: s.customer_id,
        startDate: s.start_date,
        endDate: s.end_date,
        planName: s.plan?.name ?? 'Personalizado',
        price: Number(s.plan?.price ?? 0),
        paidAmount: s.payment?.length ? s.payment.reduce((sum, p) => sum + Number(p.amount), 0) : null,
      })),
    }));
  }, []);

  const toggle = (memberId: string) => {
    if (history[memberId]) {
      setHistory((prev) => {
        const next = { ...prev };
        delete next[memberId];
        return next;
      });
    } else {
      loadHistory(memberId);
    }
  };

  // Apagar a matrícula também apaga o pagamento dela (FK com cascade no banco).
  const deleteMembership = async (membership: Membership) => {
    const { error } = await supabase.from('subscription').delete().eq('id', membership.id);
    if (error) { setError(`Não foi possível excluir: ${errorMessage(error)}`); return; }
    await loadHistory(membership.memberId);
  };

  const updateDates = async (membership: Membership, startDate: string, endDate: string) => {
    if (endDate <= startDate) throw new Error('O fim precisa ser depois do início.');
    const { error } = await supabase
      .from('subscription')
      .update({ start_date: startDate, end_date: endDate, updated_at: new Date().toISOString() })
      .eq('id', membership.id);
    if (error) throw new Error(errorMessage(error));
    await loadHistory(membership.memberId);
  };

  return {
    members, totalMembers, listLimit: LIST_LIMIT,
    search, setSearch,
    error, setError,
    history, loadingId,
    toggle, deleteMembership, updateDates,
  };
}
