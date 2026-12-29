'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errorMessage, escapeLike } from '@/lib/format';
import type { Flash, MemberRow, Plan, SortField, View } from '../types';

export const PAGE_SIZE = 100;

export function useMembers() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState<Flash>(null);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sort, setSort] = useState<{ field: SortField; ascending: boolean }>({ field: 'end_date', ascending: true });
  const [view, setView] = useState<View>('active');
  const [page, setPage] = useState(0);

  // Espera a pessoa parar de digitar antes de consultar.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => setPage(0), [debouncedSearch, view, sort]);

  const fetchPlans = useCallback(async () => {
    const { data, error } = await supabase
      .from('plan')
      .select('id, name, price, duration_days')
      .eq('is_active', true)
      .order('price', { ascending: true });
    if (error) setFlash({ tone: 'error', text: `Não foi possível carregar os planos: ${errorMessage(error)}` });
    else setPlans((data ?? []).map((p) => ({ ...p, price: Number(p.price) })));
  }, []);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('member_overview')
      .select('*', { count: 'exact' })
      .eq('status', view)
      .order(sort.field, { ascending: sort.ascending, nullsFirst: false })
      .order('name', { ascending: true })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    const term = escapeLike(debouncedSearch);
    if (term) query = query.ilike('name', `%${term}%`);

    const { data, error, count } = await query;
    if (error) {
      setFlash({ tone: 'error', text: `Não foi possível carregar a lista: ${errorMessage(error)}` });
    } else {
      setMembers((data ?? []) as MemberRow[]);
      setTotal(count ?? 0);
    }
    setLoading(false);
  }, [view, sort, page, debouncedSearch]);

  useEffect(() => { fetchPlans(); }, [fetchPlans]);
  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  const toggleSort = (field: SortField) =>
    setSort((s) => ({ field, ascending: s.field === field ? !s.ascending : true }));

  const setArchived = async (member: MemberRow, archived: boolean) => {
    const { error } = await supabase
      .from('customer')
      .update({ status: archived ? 'archived' : 'active', updated_at: new Date().toISOString() })
      .eq('id', member.id);
    if (error) {
      setFlash({ tone: 'error', text: `Não foi possível ${archived ? 'arquivar' : 'restaurar'}: ${errorMessage(error)}` });
      return;
    }
    setFlash({ tone: 'success', text: `${member.name} ${archived ? 'arquivada' : 'restaurada'}.` });
    await fetchMembers();
  };

  return {
    members, total, plans, loading,
    flash, setFlash,
    search, setSearch,
    sort, toggleSort,
    view, setView,
    page, setPage, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    refresh: fetchMembers,
    setArchived,
  };
}
