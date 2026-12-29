'use client';

import { useState } from 'react';
import { InlineAlert } from '@/components/Feedback';
import { useMembers } from './hooks/useMembers';
import { MembersToolbar } from './components/MembersToolbar';
import { MembersTable } from './components/MembersTable';
import { CreateMemberModal } from './components/CreateMemberModal';
import { EditMemberModal } from './components/EditMemberModal';
import { RenewMemberModal } from './components/RenewMemberModal';
import type { MemberRow } from './types';

type Dialog = { kind: 'create' } | { kind: 'edit'; member: MemberRow } | { kind: 'renew'; member: MemberRow } | null;

export default function Members() {
  const m = useMembers();
  const [dialog, setDialog] = useState<Dialog>(null);

  const done = async (message: string) => {
    setDialog(null);
    m.setFlash({ tone: 'success', text: message });
    await m.refresh();
  };

  return (
    <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <MembersToolbar
        search={m.search}
        onSearchChange={m.setSearch}
        view={m.view}
        onViewChange={m.setView}
        onOpenCreate={() => setDialog({ kind: 'create' })}
        total={m.total}
      />

      {m.flash && (
        <div className="mb-4">
          <InlineAlert tone={m.flash.tone} onClose={() => m.setFlash(null)}>{m.flash.text}</InlineAlert>
        </div>
      )}

      <MembersTable
        members={m.members}
        loading={m.loading}
        sort={m.sort}
        onSort={m.toggleSort}
        onEdit={(member) => setDialog({ kind: 'edit', member })}
        onRenew={(member) => setDialog({ kind: 'renew', member })}
        onArchive={m.setArchived}
        view={m.view}
      />

      {m.pageCount > 1 && (
        <div className="flex justify-center items-center gap-3 mt-4 text-sm">
          <button disabled={m.page === 0} onClick={() => m.setPage(m.page - 1)} className="px-3 py-1.5 rounded border disabled:opacity-40">← Anterior</button>
          <span className="opacity-70">Página {m.page + 1} de {m.pageCount}</span>
          <button disabled={m.page + 1 >= m.pageCount} onClick={() => m.setPage(m.page + 1)} className="px-3 py-1.5 rounded border disabled:opacity-40">Próxima →</button>
        </div>
      )}

      {dialog?.kind === 'create' && <CreateMemberModal plans={m.plans} onClose={() => setDialog(null)} onSuccess={done} />}
      {dialog?.kind === 'edit' && <EditMemberModal member={dialog.member} onClose={() => setDialog(null)} onSuccess={done} />}
      {dialog?.kind === 'renew' && <RenewMemberModal member={dialog.member} plans={m.plans} onClose={() => setDialog(null)} onSuccess={done} />}
    </main>
  );
}
