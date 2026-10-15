import { getTournamentResults } from '@/app/actions';
import { getPublicMatches, getPublicPlayers, getPublicTables, getPublicTournament } from '@/lib/public-tournament';
import { notFound } from 'next/navigation';
import { PublicTournamentOverview } from '@/app/components/PublicTournamentOverview';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await getPublicTournament(id);
  if (!tournament) return { title: 'Not Found' };
  return {
      title: `Theo dõi Giải: ${tournament.name}`,
      description: 'Cổng thông tin trực tuyến dành cho cơ thủ & khán giả.',
  };
}

export default async function PublicTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await getPublicTournament(id);
  if (!tournament) notFound();

  const [players, matches, tables] = await Promise.all([
    getPublicPlayers(id), getPublicMatches(id), getPublicTables(id),
  ]);

  const results = await getTournamentResults(id);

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
