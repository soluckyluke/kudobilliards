import { canManageTournament, getTournament, getPlayers, getMatches, getTables, getWildCardGroups, getAvailableLBSlots, getTournamentResults, getTournamentVenueOptions } from '@/app/actions';
import { TournamentScheduleInfo } from '@/app/components/TournamentScheduleInfo';
import { ScheduleEditor } from '@/app/components/ScheduleEditor';
import { toVnLocalInput } from '@/lib/datetime';
import { getTournamentStatusLabel } from '@/lib/tournament-status';
import { CompetitionLabel } from '@/app/components/CompetitionLabel';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { PlayerManager } from '@/app/components/PlayerManager';
import { BracketView } from '@/app/components/BracketView';
import { PodiumBanner } from '@/app/components/PodiumBanner';
import { CompleteTournamentButton } from '@/app/components/CompleteTournamentButton';
import { AppShell } from '@/app/components/AppShell';

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const allowed = await canManageTournament(id);
  if (!allowed) notFound();

  const tournament = await getTournament(id);
  if (!tournament) notFound();

  const [players, matches, tables, wcGroups, availableLBSlots] = await Promise.all([
    getPlayers(id), getMatches(id), getTables(id), getWildCardGroups(id), getAvailableLBSlots(id),
  ]);

  const results = await getTournamentResults(id);
  const venueOptions = await getTournamentVenueOptions(id);
  const hasStartedMatch = matches.some(match => {
    const isByeMatch = match.player1_id?.startsWith('BYE_') || match.player2_id?.startsWith('BYE_');
    return match.status === 'playing' || (!isByeMatch && match.winner_id !== null);
  });

  return (
    <AppShell>
      <div style={{ marginBottom: '2rem' }}>
        <Link href="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', marginBottom: '1rem', fontWeight: 500 }}>
          <ChevronLeft size={18} />
          Quay lại Bảng điều khiển
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: 0 }}>
              <h1 className="title kudo-manage-title" style={{ marginBottom: 0 }}>{tournament.name}</h1>
              <span className={`badge badge-${tournament.status}`} style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{getTournamentStatusLabel(tournament.status)}</span>
            </div>
            <div style={{ flexBasis: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', order: 2 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 }}>
                <CompetitionLabel tournament={tournament} />
                <TournamentScheduleInfo tournament={tournament} compact={false} fontSize="0.92rem" />
              </div>
              <ScheduleEditor
                tournamentId={tournament.id}
                options={venueOptions}
                defaults={{ starts_at: toVnLocalInput(tournament.starts_at), ends_at: toVnLocalInput(tournament.ends_at), venue_id: tournament.venue_id ?? null }}
                competition={{ max_players: tournament.max_players, game_type: tournament.game_type, rank_from: tournament.rank_from, rank_to: tournament.rank_to, break_rule: tournament.break_rule, race_to: tournament.race_to }}
                isRegistering={tournament.status === 'draft'}
                registeredCount={players.filter(p => !p.id.startsWith('BYE_')).length}
                tournamentName={tournament.name}
                thumbnailUrl={tournament.thumbnail_url}
                format={tournament.format}
                wildcardSlots={tournament.wildcard_slots}
                canEditFormat={(tournament.status === 'draft' || tournament.status === 'active') && !hasStartedMatch}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
                {results?.isComplete && tournament.status !== 'completed' && (
                  <CompleteTournamentButton tournamentId={tournament.id} />
                )}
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

      {results && <PodiumBanner results={results} />}

      {tournament.status === 'draft' ? (
        <PlayerManager tournamentId={tournament.id} initialPlayers={players} maxPlayers={tournament.max_players ?? null} />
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
    </AppShell>
  );
}
