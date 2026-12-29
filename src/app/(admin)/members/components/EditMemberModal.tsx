'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { InlineAlert } from '@/components/Feedback';
import { Modal, useFormClasses } from '@/components/Modal';
import { errorMessage } from '@/lib/format';
import type { MemberRow } from '../types';

interface EditMemberModalProps {
  member: MemberRow;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

/** Edita dados da aluna e o dia de vencimento (vale a partir da próxima renovação). */
export function EditMemberModal({ member, onClose, onSuccess }: EditMemberModalProps) {
  const f = useFormClasses();
  const [form, setForm] = useState({
    name: member.name,
    phone: member.phone ?? '',
    email: member.email ?? '',
    notes: member.notes ?? '',
    dueDay: member.due_day ? String(member.due_day) : '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const dueDay = form.dueDay === '' ? null : Number(form.dueDay);
    if (!form.name.trim()) { setError('Informe o nome.'); return; }
    if (dueDay !== null && !(Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31)) {
      setError('Dia de vencimento deve ser de 1 a 31.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase
      .from('customer')
      .update({
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        notes: form.notes.trim() || null,
        due_day: dueDay,
        updated_at: new Date().toISOString(),
      })
      .eq('id', member.id);
    setSubmitting(false);
    if (error) { setError(errorMessage(error)); return; }
    onSuccess(`Dados de ${form.name.trim()} salvos.`);
  };

  return (
    <Modal title="Editar aluna">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={f.label}>Nome</label>
          <input value={form.name} onChange={set('name')} className={f.input} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={f.label}>Telefone</label>
            <input type="tel" value={form.phone} onChange={set('phone')} className={f.input} />
          </div>
          <div>
            <label className={f.label}>Email</label>
            <input type="email" value={form.email} onChange={set('email')} className={f.input} />
          </div>
        </div>
        <div>
          <label className={f.label}>Dia de vencimento</label>
          <input
            type="number" min={1} max={31} value={form.dueDay} onChange={set('dueDay')} className={f.input}
            placeholder={member.effective_due_day ? `Hoje: dia ${member.effective_due_day} (do último vencimento)` : 'Dia do mês'}
          />
          <p className="text-[11px] mt-1 opacity-60">Vale a partir da próxima renovação. O vencimento atual não muda.</p>
        </div>
        <div>
          <label className={f.label}>Anotações</label>
          <textarea rows={3} value={form.notes} onChange={set('notes')} className={f.input} />
        </div>

        {error && <InlineAlert>{error}</InlineAlert>}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className={f.secondary}>Cancelar</button>
          <button type="submit" disabled={submitting} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg font-bold shadow-lg shadow-blue-500/20 disabled:opacity-50">
            {submitting ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
