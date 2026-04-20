import { getTournament, getPlayers, getMatches, getTables } from '@/app/actions';
import { notFound } from 'next/navigation';
import { PublicTournamentOverview } from '@/app/components/PublicTournamentOverview';

// Generate dynamic metadata for the tournament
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
  
  if (!tournament) {
    notFound();
  }

  const players = await getPlayers(id);
  const matches = await getMatches(id);
  const tables = await getTables(id);

  return (
    <PublicTournamentOverview 
      tournament={tournament} 
      matches={matches} 
      players={players} 
      tables={tables} 
    />
  );
}
