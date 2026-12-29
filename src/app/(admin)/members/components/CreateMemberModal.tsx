'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { InlineAlert } from '@/components/Feedback';
import { Modal, useFormClasses } from '@/components/Modal';
import { formatDateBR, todayISO } from '@/lib/dates';
import { PAYMENT_METHODS, errorMessage, formatCurrency, parseMoney } from '@/lib/format';
import type { Plan } from '../types';
import { defaultPlanId } from '../utils';

interface CreateMemberModalProps {
  plans: Plan[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/** Cadastra aluna + matrícula + pagamento numa chamada só (create_member_with_subscription). */
export function CreateMemberModal({ plans, onClose, onSuccess }: CreateMemberModalProps) {
  const f = useFormClasses();
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '', paymentNotes: '' });
  const [planId, setPlanId] = useState(() => defaultPlanId(plans, null));
  const [amount, setAmount] = useState(() => String(plans.find((p) => p.id === planId)?.price ?? ''));
  const [method, setMethod] = useState('pix');
  const [paidOn, setPaidOn] = useState(todayISO());
  const [dueDay, setDueDay] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const changePlan = (id: string) => {
    setPlanId(id);
    const plan = plans.find((p) => p.id === id);
    if (plan) setAmount(String(plan.price));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amountNumber = parseMoney(amount);
    const dueDayNumber = dueDay === '' ? null : Number(dueDay);
    if (!form.name.trim()) { setError('Informe o nome.'); return; }
    if (amountNumber === null) { setError('Valor inválido.'); return; }
    if (dueDayNumber !== null && !(Number.isInteger(dueDayNumber) && dueDayNumber >= 1 && dueDayNumber <= 31)) {
      setError('Dia de vencimento deve ser de 1 a 31.');
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.rpc('create_member_with_subscription', {
      p_name: form.name,
      p_phone: form.phone,
      p_email: form.email,
      p_notes: form.notes,
      p_plan_id: planId,
      p_amount: amountNumber,
      p_method: method,
      p_payment_notes: form.paymentNotes,
      p_paid_on: paidOn,
      p_due_day: dueDayNumber,
    });
    setSubmitting(false);
    if (error) { setError(errorMessage(error)); return; }
    const result = data as { end_date: string };
    onSuccess(`${form.name.trim()} cadastrada. Vence em ${formatDateBR(result.end_date)}.`);
  };

  return (
    <Modal title="Nova aluna">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={f.label}>Nome completo</label>
          <input autoFocus value={form.name} onChange={set('name')} className={f.input} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={f.label}>Telefone</label>
            <input type="tel" value={form.phone} onChange={set('phone')} className={f.input} placeholder="(11) 99999-9999" />
          </div>
          <div>
            <label className={f.label}>Email</label>
            <input type="email" value={form.email} onChange={set('email')} className={f.input} />
          </div>
        </div>
        <div>
          <label className={f.label}>Anotações</label>
          <textarea rows={2} value={form.notes} onChange={set('notes')} className={f.input} />
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
          <h3 className="text-xs font-bold text-orange-500 uppercase mb-3">Matrícula e pagamento</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={f.label}>Plano</label>
              <select value={planId} onChange={(e) => changePlan(e.target.value)} className={f.input} required>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} - {formatCurrency(p.price)}</option>)}
              </select>
            </div>
            <div>
              <label className={f.label}>Valor (R$)</label>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={f.input} required />
            </div>
            <div>
              <label className={f.label}>Forma</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={f.input}>
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className={f.label}>Data do pagamento</label>
              <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={f.input} required />
            </div>
            <div className="col-span-2">
              <label className={f.label}>Dia de vencimento (opcional)</label>
              <input
                type="number" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className={f.input}
                placeholder={`Padrão: dia ${Number(paidOn.slice(8, 10))} (dia do pagamento)`}
              />
            </div>
          </div>
          <div className="mt-3">
            <label className={f.label}>Obs. do pagamento</label>
            <input value={form.paymentNotes} onChange={set('paymentNotes')} className={f.input} placeholder="Ex: pago parcial..." />
          </div>
        </div>

        {error && <InlineAlert>{error}</InlineAlert>}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className={f.secondary}>Cancelar</button>
          <button type="submit" disabled={submitting || plans.length === 0} className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2.5 rounded-lg font-bold shadow-lg shadow-orange-500/20 disabled:opacity-50">
            {submitting ? 'Salvando...' : 'Cadastrar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
