import db from '@/lib/db';
import { Tournament, Player, Match, Table, getClubProfile } from '@/app/actions';
import { BracketView } from '@/app/components/BracketView';
import { notFound } from 'next/navigation';
import { AutoRefresher } from './components/AutoRefresher';
import { NewsTicker } from './components/NewsTicker';

export default async function TvBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Protect VIP route
  const profile = await getClubProfile();
  if (!profile || profile.subscription_tier !== 'vip') {
     return (
        <div style={{ minHeight: '100vh', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center', padding: '2rem' }}>
           <div>
              <h1 style={{ fontSize: '3rem', color: '#ff5252', marginBottom: '1rem' }}>VÙNG ĐẤT VIP</h1>
              <p style={{ fontSize: '1.2rem', color: '#aaa', maxWidth: '600px', margin: '0 auto', lineHeight: 1.6 }}>Tính năng Trình chiếu Tivi Màn Hình Lớn chỉ dành riêng cho các Câu lạc bộ sử dụng Gói Cước VIP. Vui lòng nâng cấp tài khoản của bạn để trải nghiệm tính năng Đột phá này.</p>
           </div>
        </div>
     );
  }

  const tournament = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id) as Tournament;
  if (!tournament) notFound();

  const players = db.prepare('SELECT * FROM players WHERE tournament_id = ? ORDER BY created_at ASC').all(id) as Player[];
  const matches = db.prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC').all(id) as Match[];
  const tables = db.prepare('SELECT * FROM tables WHERE tournament_id = ?').all(id) as Table[];

  return (
    <div style={{ minHeight: '100vh', background: '#000', padding: '2rem', overflowX: 'auto', fontFamily: 'sans-serif' }}>
      <AutoRefresher intervalSeconds={5} />
      
      {/* Header cho Màn hình Tivi */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4rem' }}>
         <div>
             <h1 style={{ fontSize: '3rem', margin: 0, fontWeight: 900, color: '#fff', textTransform: 'uppercase', letterSpacing: '2px' }}>
                 {tournament.name}
             </h1>
             <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                 <span style={{ background: '#ffeb3b', color: '#000', padding: '0.4rem 1rem', borderRadius: '4px', fontWeight: 'bold' }}>LIVE BOARD</span>
                 <span style={{ color: '#fff' }}>{profile.club_name || 'Billiards Club'}</span>
             </div>
         </div>
         <div style={{ textAlign: 'right' }}>
             <p style={{ margin: 0, color: '#666', fontSize: '1.2rem', textTransform: 'uppercase' }}>Tự động làm mới: 5s</p>
         </div>
      </div>

      <div style={{ transform: 'scale(1.2)', transformOrigin: 'top left', paddingBottom: '10rem' }}>
          <BracketView 
             tournamentId={id} 
             matches={matches} 
             players={players} 
             tables={tables}
             readOnly={true} /* Critical prop: disable clicking! */
             format={tournament.format}
          />
      </div>

      <NewsTicker matches={matches} players={players} tables={tables} />
    </div>
  );
}
