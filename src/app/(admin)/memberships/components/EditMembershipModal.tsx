'use client';

import React, { useState } from 'react';
import { InlineAlert } from '@/components/Feedback';
import { Modal, useFormClasses } from '@/components/Modal';
import type { Membership } from '../types';

interface EditMembershipModalProps {
  membership: Membership;
  memberName: string;
  onClose: () => void;
  onSave: (membership: Membership, startDate: string, endDate: string) => Promise<void>;
}

export function EditMembershipModal({ membership, memberName, onClose, onSave }: EditMembershipModalProps) {
  const f = useFormClasses();
  const [startDate, setStartDate] = useState(membership.startDate);
  const [endDate, setEndDate] = useState(membership.endDate);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSave(membership, startDate, endDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Editar vigência" subtitle={<>Aluna: <span className="font-medium text-orange-500">{memberName}</span></>}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={f.label}>Início</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={f.input} required />
          </div>
          <div>
            <label className={f.label}>Vencimento</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={f.input} required />
          </div>
        </div>
        {error && <InlineAlert>{error}</InlineAlert>}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className={f.secondary}>Cancelar</button>
          <button type="submit" disabled={submitting} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg font-bold disabled:opacity-50">
            {submitting ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
