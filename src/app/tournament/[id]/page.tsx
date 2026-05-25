import { getTournament, getPlayers, getMatches, getTables, getWildCardGroups, getAvailableLBSlots } from '@/app/actions';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { PlayerManager } from '@/app/components/PlayerManager';
import { BracketView } from '@/app/components/BracketView';

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await getTournament(id);
  
  if (!tournament) {
    notFound();
  }

  const players = await getPlayers(id);
  const matches = await getMatches(id);
  const tables = await getTables(id);
  const wcGroups = await getWildCardGroups(id);
  const availableLBSlots = await getAvailableLBSlots(id);

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', marginBottom: '1rem', fontWeight: 500 }}>
          <ChevronLeft size={18} />
          Quay lại Bảng điều khiển
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <h1 className="title" style={{ marginBottom: 0 }}>{tournament.name}</h1>
              <span className={`badge badge-${tournament.status}`}>{tournament.status.toUpperCase()}</span>
            </div>
            
            <div style={{ display: 'flex', gap: '0.8rem' }}>
                <Link 
                   href={`/tv/${tournament.id}`}
                   className="btn"
                   target="_blank"
                   style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #FFD700', color: '#000', backgroundColor: '#FFD700', fontWeight: 'bold' }}
                >
                   📺 Phát Lên TV (VIP)
                </Link>
                <Link 
                   href={`/tournament/${tournament.id}/view`}
                   className="btn btn-secondary"
                   target="_blank"
                   style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #4CAF50', color: '#4CAF50', backgroundColor: 'rgba(76, 175, 80, 0.1)' }}
                >
                   <ExternalLink size={16} /> Dành Cho Khán Giả
                </Link>
            </div>
        </div>
      </div>

      {tournament.status === 'draft' ? (
        <PlayerManager tournamentId={tournament.id} initialPlayers={players} />
      ) : (
        <BracketView 
          tournamentId={tournament.id} 
          matches={matches} 
          players={players} 
          tables={tables} 
          format={tournament.format}
          wcGroups={wcGroups}
          availableLBSlots={availableLBSlots}
        />
      )}
    </div>
  );
}
