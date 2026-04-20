'use client';

import { deleteTournament } from '@/app/actions';

export function DeleteTournamentButton({ tournamentId }: { tournamentId: string }) {
    function handleDelete(e: React.FormEvent) {
        if (!window.confirm('Có chắc chắn bạn muốn xoá giải đấu này không? Hành động này không thể hoàn tác.')) {
            e.preventDefault();
        }
    }

    return (
        <form action={async () => {
            await deleteTournament(tournamentId);
        }} onSubmit={handleDelete}>
           <button type="submit" className="btn" style={{ width: '100%', padding: '0.4rem 1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '4px', fontSize: '0.85rem', cursor: 'pointer' }}>
              Xóa giải đấu
           </button>
        </form>
    );
}
