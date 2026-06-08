'use client';

import { completeTournament } from '@/app/actions';
import { useTransition } from 'react';

export function CompleteTournamentButton({ tournamentId }: { tournamentId: string }) {
    const [isPending, startTransition] = useTransition();

    function handleClick() {
        if (!confirm('Xác nhận kết thúc giải đấu và công bố kết quả chính thức?')) return;
        startTransition(async () => { await completeTournament(tournamentId); });
    }

    return (
        <button
            onClick={handleClick}
            disabled={isPending}
            style={{
                background: isPending
                    ? 'rgba(255,215,0,0.35)'
                    : 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
                color: '#000',
                border: 'none',
                borderRadius: '8px',
                padding: '0.7rem 1.4rem',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: isPending ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: isPending ? 'none' : '0 4px 15px rgba(255,215,0,0.35)',
                whiteSpace: 'nowrap',
                minHeight: '44px',
            }}
        >
            {isPending ? '⏳ Đang xử lý...' : '🏆 Kết thúc giải & Công bố kết quả'}
        </button>
    );
}
