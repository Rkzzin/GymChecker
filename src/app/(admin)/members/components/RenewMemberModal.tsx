'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { InlineAlert } from '@/components/Feedback';
import { Modal, useFormClasses } from '@/components/Modal';
import { formatDateBR, todayISO } from '@/lib/dates';
import { PAYMENT_METHODS, errorMessage, formatCurrency, parseMoney } from '@/lib/format';
import type { MemberRow, Plan } from '../types';
import { defaultPlanId } from '../utils';

interface Preview {
  start_date: string;
  end_date: string;
  due_day: number;
  restarted: boolean;
}

interface RenewMemberModalProps {
  member: MemberRow;
  plans: Plan[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/**
 * Renovar = lançar o pagamento do mês. Tudo vem preenchido (plano, valor, Pix, hoje),
 * então o caminho normal é: RENOVAR → Confirmar.
 * As datas são calculadas no banco (preview_renewal / renew_subscription).
 */
export function RenewMemberModal({ member, plans, onClose, onSuccess }: RenewMemberModalProps) {
  const f = useFormClasses();
  const [planId, setPlanId] = useState(() => defaultPlanId(plans, member.plan_id));
  const plan = plans.find((p) => p.id === planId);
  const [amount, setAmount] = useState(() => String(plan?.price ?? ''));
  const [method, setMethod] = useState('pix');
  const [paidOn, setPaidOn] = useState(todayISO());
  const [dueDay, setDueDay] = useState(member.effective_due_day ? String(member.effective_due_day) : '');
  const [manualEnd, setManualEnd] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dueDayNumber = dueDay === '' ? null : Number(dueDay);
  const dueDayChanged = dueDayNumber !== null && dueDayNumber !== member.effective_due_day;
  const dueDayValid = dueDayNumber === null || (Number.isInteger(dueDayNumber) && dueDayNumber >= 1 && dueDayNumber <= 31);

  // Plano novo → valor do plano.
  useEffect(() => {
    if (plan) setAmount(String(plan.price));
  }, [planId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prévia das datas sempre que algo que muda o cálculo mudar.
  useEffect(() => {
    if (!planId || !paidOn || !dueDayValid) return;
    let cancelled = false;
    supabase
      .rpc('preview_renewal', {
        p_customer_id: member.id,
        p_plan_id: planId,
        p_paid_on: paidOn,
        p_due_day: dueDayChanged ? dueDayNumber : null,
      })
      .single<Preview>()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { setPreview(null); setPreviewError(errorMessage(error)); return; }
        setPreview(data);
        setPreviewError('');
      });
    return () => { cancelled = true; };
  }, [member.id, planId, paidOn, dueDayNumber, dueDayChanged, dueDayValid]);

  const endDate = manualEnd ?? preview?.end_date ?? '';
  const amountNumber = parseMoney(amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (amountNumber === null) { setError('Valor inválido.'); return; }
    if (!dueDayValid) { setError('Dia de vencimento deve ser de 1 a 31.'); return; }
    setSubmitting(true);
    const { data, error } = await supabase.rpc('renew_subscription', {
      p_customer_id: member.id,
      p_expected_end_date: member.end_date,
      p_plan_id: planId,
      p_amount: amountNumber,
      p_method: method,
      p_payment_notes: notes,
      p_paid_on: paidOn,
      p_due_day: dueDayChanged ? dueDayNumber : null,
      p_end_date: manualEnd,
    });
    setSubmitting(false);
    if (error) { setError(errorMessage(error)); return; }
    const result = data as { end_date: string; amount: number };
    onSuccess(`${member.name}: pagamento de ${formatCurrency(result.amount)} lançado. Vence em ${formatDateBR(result.end_date)}.`);
  };

  return (
    <Modal
      title="Renovar matrícula"
      subtitle={<>Aluna: <span className="font-bold text-orange-500">{member.name}</span> · vencimento atual {formatDateBR(member.end_date)}</>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Resumo: o que vai ser lançado */}
        <div className={`rounded-lg border p-3 text-sm ${f.darkMode ? 'border-gray-700 bg-gray-800/50' : 'border-gray-200 bg-gray-50'}`}>
          <div className="flex justify-between"><span className="opacity-70">Plano</span><b>{plan?.name ?? '-'}</b></div>
          <div className="flex justify-between"><span className="opacity-70">Valor</span><b>{amountNumber === null ? '-' : formatCurrency(amountNumber)}</b></div>
          <div className="flex justify-between"><span className="opacity-70">Pagamento</span><b>{PAYMENT_METHODS.find((m) => m.value === method)?.label} · {formatDateBR(paidOn)}</b></div>
          <div className="flex justify-between text-base mt-1">
            <span className="opacity-70">Novo vencimento</span>
            <b className="text-green-600 dark:text-green-400">{endDate ? formatDateBR(endDate) : '...'}</b>
          </div>
        </div>

        {preview?.restarted && !manualEnd && member.end_date && (
          <InlineAlert tone="info">
            Pagamento com mais de 5 dias de atraso: a contagem recomeça em {formatDateBR(preview.start_date)} e o dia de vencimento passa a ser {preview.due_day}.
          </InlineAlert>
        )}
        {previewError && <InlineAlert>{previewError}</InlineAlert>}

        <button type="button" onClick={() => setShowDetails((v) => !v)} className="text-xs font-semibold text-orange-600 hover:underline">
          {showDetails ? 'Esconder detalhes' : 'Mudar plano, valor, forma, data ou vencimento'}
        </button>

        {showDetails && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={f.label}>Plano</label>
                <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={f.input} required>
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
              <div>
                <label className={f.label}>Dia de vencimento</label>
                <input type="number" min={1} max={31} value={dueDay} onChange={(e) => { setDueDay(e.target.value); setManualEnd(null); }} className={f.input} />
              </div>
              <div>
                <label className={f.label}>Vencimento</label>
                <input type="date" value={endDate} onChange={(e) => setManualEnd(e.target.value || null)} className={f.input} />
              </div>
            </div>
            {manualEnd && (
              <button type="button" onClick={() => setManualEnd(null)} className="text-xs text-orange-600 hover:underline">
                Voltar ao vencimento calculado ({preview ? formatDateBR(preview.end_date) : '...'})
              </button>
            )}
            <div>
              <label className={f.label}>Observação (opcional)</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className={f.input} />
            </div>
          </div>
        )}

        {error && <InlineAlert>{error}</InlineAlert>}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className={f.secondary}>Cancelar</button>
          <button
            type="submit"
            autoFocus
            disabled={submitting || !preview || plans.length === 0}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-bold shadow-lg shadow-green-500/20 disabled:opacity-50"
          >
            {submitting ? 'Lançando...' : 'Confirmar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
