'use client';

import React, { useState } from 'react';

type Tone = 'error' | 'success' | 'info';

const TONES: Record<Tone, string> = {
  error: 'bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-900 dark:text-red-300',
  success: 'bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-900 dark:text-green-300',
  info: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-900/20 dark:border-amber-900 dark:text-amber-300',
};

/** Mensagem na própria tela (no lugar de alert()). */
export function InlineAlert({ tone = 'error', children, onClose }: { tone?: Tone; children: React.ReactNode; onClose?: () => void }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${TONES[tone]}`}>
      <div>{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Fechar">✕</button>
      )}
    </div>
  );
}

/**
 * Botão com confirmação no lugar (no lugar de confirm()):
 * primeiro clique mostra "Confirmar? Sim / Não".
 */
export function ConfirmButton({
  label, question, confirmLabel = 'Sim', onConfirm, className = '', danger = false,
}: {
  label: React.ReactNode;
  question: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
  className?: string;
  danger?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return <button type="button" onClick={() => setAsking(true)} className={className}>{label}</button>;
  }

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span className="opacity-80">{question}</span>
      <button
        type="button"
        disabled={busy}
        onClick={confirm}
        className={`px-2 py-1 rounded font-bold text-white disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-orange-600 hover:bg-orange-700'}`}
      >
        {busy ? '...' : confirmLabel}
      </button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className="px-2 py-1 rounded border border-gray-300 dark:border-gray-700">
        Não
      </button>
    </span>
  );
}
