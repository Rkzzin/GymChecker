import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/format';
import { Plan } from '../types';

export function usePlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('plan')
      .select('*')
      .order('is_active', { ascending: false })
      .order('price', { ascending: true });
    setLoading(false);
    if (error) { setError(`Não foi possível carregar os planos: ${errorMessage(error)}`); return; }
    setPlans(((data ?? []) as Plan[]).map((p) => ({ ...p, price: Number(p.price) })));
  }, []);

  /** Lança erro se falhar (o formulário não limpa os campos) e mostra a mensagem na página. */
  const savePlan = async (planData: Omit<Plan, 'id' | 'is_active'>, id?: string) => {
    setError('');
    const { error } = id
      ? await supabase.from('plan').update({ ...planData, updated_at: new Date().toISOString() }).eq('id', id)
      : await supabase.from('plan').insert([{ ...planData, is_active: true }]);
    if (error) {
      setError(`Não foi possível salvar o plano: ${errorMessage(error)}`);
      throw error;
    }
    await fetchPlans();
  };

  const toggleStatus = async (plan: Plan) => {
    setError('');
    const { error } = await supabase.from('plan').update({ is_active: !plan.is_active }).eq('id', plan.id);
    if (error) { setError(`Não foi possível alterar o status do plano: ${errorMessage(error)}`); return; }
    setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, is_active: !p.is_active } : p)));
  };

  useEffect(() => { fetchPlans(); }, [fetchPlans]);

  return { plans, loading, error, setError, savePlan, toggleStatus };
}
