'use client';

import { useState } from 'react';
import { InlineAlert } from '@/components/Feedback';
import { useFormClasses } from '@/components/Modal';
import { useMemberships } from './hooks/useMemberships';
import { MembershipsToolbar } from './components/MembershipsToolbar';
import { MembersList } from './components/MembersList';
import { EditMembershipModal } from './components/EditMembershipModal';
import type { Membership } from './types';

export default function Memberships() {
  const m = useMemberships();
  const { darkMode, card } = useFormClasses();
  const [editing, setEditing] = useState<{ membership: Membership; memberName: string } | null>(null);
  const inputClass = darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-900';

  return (
    <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <MembershipsToolbar searchQuery={m.search} onSearchChange={m.setSearch} cardClass={card} inputClass={inputClass} />

      {m.error && <div className="mb-4"><InlineAlert onClose={() => m.setError('')}>{m.error}</InlineAlert></div>}
      {m.totalMembers > m.members.length && (
        <p className="text-xs opacity-60 mb-3">Mostrando {m.members.length} de {m.totalMembers}. Busque pelo nome para achar outra aluna.</p>
      )}

      <MembersList
        members={m.members}
        history={m.history}
        loadingId={m.loadingId}
        onToggle={m.toggle}
        onEdit={(membership, memberName) => setEditing({ membership, memberName })}
        onDelete={m.deleteMembership}
      />

      {editing && (
        <EditMembershipModal
          membership={editing.membership}
          memberName={editing.memberName}
          onClose={() => setEditing(null)}
          onSave={m.updateDates}
        />
      )}
    </main>
  );
}
