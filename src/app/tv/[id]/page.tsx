import { canManageTournament, getClubProfile, getTournamentResults } from '@/app/actions';
import { getCurrentUser } from '@/lib/auth';
import { getPublicMatches, getPublicPlayers, getPublicTables, getPublicTournament } from '@/lib/public-tournament';
import { BracketView } from '@/app/components/BracketView';
import { PodiumBanner } from '@/app/components/PodiumBanner';
import { notFound } from 'next/navigation';
import { AutoRefresher } from './components/AutoRefresher';
import { NewsTicker } from './components/NewsTicker';
export default async function TvBoardPage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    // Chỉ chủ giải hoặc super admin được chiếu TV
    const user = await getCurrentUser();
    if (!user || !(await canManageTournament(id)))
        notFound();
    // Protect VIP route (super admin không cần gói VIP)
    const profile = await getClubProfile();
    if (!profile || (user.role !== 'super_admin' && profile.subscription_tier !== 'vip')) {
        return (<div style={{ minHeight: '100vh', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center', padding: '2rem' }}>
           <div>
              <h1 style={{ fontSize: '3rem', color: '#ff5252', marginBottom: '1rem' }}>VÙNG ĐẤT VIP</h1>
              <p style={{ fontSize: '1.2rem', color: '#aaa', maxWidth: '600px', margin: '0 auto', lineHeight: 1.6 }}>Tính năng Trình chiếu Tivi Màn Hình Lớn chỉ dành riêng cho các Câu lạc bộ sử dụng Gói Cước VIP. Vui lòng nâng cấp tài khoản của bạn để trải nghiệm tính năng Đột phá này.</p>
           </div>
        </div>);
    }
    const tournament = await getPublicTournament(id);
    if (!tournament)
        notFound();
    const [players, matches, tables] = await Promise.all([
        getPublicPlayers(id), getPublicMatches(id), getPublicTables(id),
    ]);
    const results = await getTournamentResults(id);
    // Full-screen celebration when Grand Final is done
    if (results?.isComplete) {
        return (<div style={{ minHeight: '100vh', background: 'radial-gradient(ellipse at center, #0a1628 0%, #000 70%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', padding: '4rem 2rem' }}>
        <AutoRefresher intervalSeconds={30}/>
        <div style={{ width: '100%', maxWidth: '1100px' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem', color: '#888', fontSize: '1.4rem', textTransform: 'uppercase', letterSpacing: '0.3em' }}>
            {profile.club_name || 'Billiards Club'} · {tournament.name}
          </div>
          <PodiumBanner results={results} tvMode={true}/>
        </div>
      </div>);
    }
    return (<div className="kudo-tv-shell" style={{ minHeight: '100vh', background: '#000', padding: '2rem', overflowX: 'auto', fontFamily: 'sans-serif' }}>
      <AutoRefresher intervalSeconds={5}/>

      {/* Header cho Màn hình Tivi */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: results ? '2rem' : '4rem' }}>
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

      {/* Partial results banner — shown above bracket once bronze is confirmed */}
      {results && <PodiumBanner results={results} tvMode={true}/>}

      <div className="kudo-tv-bracket" style={{ transform: 'scale(1.2)', transformOrigin: 'top left', paddingBottom: '10rem' }}>
          <BracketView tournamentId={id} matches={matches} players={players} tables={tables} readOnly={true} format={tournament.format}/>
      </div>

      <NewsTicker matches={matches} players={players} tables={tables}/>
    </div>);
}
