'use client';

import { Match, PublicPlayer, Table } from '@/app/actions';

export function NewsTicker({ matches, players, tables }: { matches: Match[], players: PublicPlayer[], tables: Table[] }) {
  // Lọc ra các trận đấu đang diễn ra
  const liveMatches = matches.filter(m => m.status === 'playing');

  if (liveMatches.length === 0) return null;

  const getPlayerName = (id: string | null) => {
    if (!id) return '?';
    if (id.startsWith('BYE_')) return 'BYE';
    return players.find(p => p.id === id)?.name || '?';
  };

  const getTableName = (id: string | null) => {
    if (!id) return '';
    return tables.find(t => t.id === id)?.name || '';
  };

  // Tạo chuỗi thông báo
  const messages = liveMatches.map(m => {
     return `🔥 ĐANG LIVE [${getTableName(m.table_id)}]: ${getPlayerName(m.player1_id)} (${m.score1}) - (${m.score2}) ${getPlayerName(m.player2_id)}`;
  });

  return (
    <div style={{
       position: 'fixed',
       bottom: 0,
       left: 0,
       right: 0,
       height: '50px',
       backgroundColor: '#ff0000',
       color: '#fff',
       display: 'flex',
       alignItems: 'center',
       zIndex: 9999,
       overflow: 'hidden',
       boxShadow: '0 -4px 15px rgba(255, 0, 0, 0.4)',
       fontFamily: 'sans-serif',
       fontWeight: 'bold',
       fontSize: '1.2rem',
       letterSpacing: '1px'
    }}>
       <div style={{
          backgroundColor: '#000',
          color: '#fff',
          padding: '0 1.5rem',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          zIndex: 2,
          borderRight: '4px solid #ffeb3b',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap'
       }}>
          Tin Trực Tiếp
       </div>
       
       {/* CSS keyframe for scrolling text */}
       <style dangerouslySetInnerHTML={{__html: `
         @keyframes scroll-left {
            0% { transform: translateX(100%); }
            100% { transform: translateX(-100%); }
         }
         .ticker-text {
            display: inline-block;
            white-space: nowrap;
            padding-left: 100%;
            animation: scroll-left 25s linear infinite;
         }
       `}} />
       
       <div style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <div className="ticker-text">
             {messages.join('   |   ')}
          </div>
       </div>
    </div>
  );
}
