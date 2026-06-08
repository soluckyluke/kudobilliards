import { getTournament, getPlayers, getMatches, getTables, getTournamentResults } from '@/app/actions';
import { notFound } from 'next/navigation';
import { PublicTournamentOverview } from '@/app/components/PublicTournamentOverview';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await getTournament(id);
  if (!tournament) return { title: 'Not Found' };
  return {
      title: `Theo dõi Giải: ${tournament.name}`,
      description: 'Cổng thông tin trực tuyến dành cho cơ thủ & khán giả.',
  };
}

export default async function PublicTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await getTournament(id);
  if (!tournament) notFound();

  const [players, matches, tables] = await Promise.all([
    getPlayers(id), getMatches(id), getTables(id),
  ]);

  const results = tournament.status === 'completed' ? await getTournamentResults(id) : null;

  return (
    <PublicTournamentOverview
      tournament={tournament}
      matches={matches}
      players={players}
      tables={tables}
      results={results}
    />
  );
}
