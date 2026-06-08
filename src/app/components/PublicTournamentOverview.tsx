'use client';

import { Tournament, Match, Player, Table, TournamentResults } from '@/app/actions';
import { BracketView } from './BracketView';
import { PodiumBanner } from './PodiumBanner';
import { useState, useMemo } from 'react';
import { Search, Trophy } from 'lucide-react';

export function PublicTournamentOverview({ tournament, matches, players, tables, results = null }: { tournament: Tournament, matches: Match[], players: Player[], tables: Table[], results?: TournamentResults | null }) {
    const [searchQuery, setSearchQuery] = useState('');

    const liveMatches = matches.filter(m => m.status === 'playing');

    const searchedPlayer = useMemo(() => {
        if (!searchQuery.trim()) return null;
        const q = searchQuery.toLowerCase().trim();
        return players.find(p => p.name.toLowerCase().includes(q));
    }, [searchQuery, players]);

    const playerMatches = useMemo(() => {
        if (!searchedPlayer) return { upcoming: null, history: [] };
        
        let upcoming = matches.find(m => 
            (m.player1_id === searchedPlayer.id || m.player2_id === searchedPlayer.id) && 
            m.winner_id === null && 
            m.player1_id !== null && 
            m.player2_id !== null &&
            !m.player1_id.startsWith('BYE_') &&
            !m.player2_id.startsWith('BYE_')
        );

        let history = matches.filter(m => 
            (m.player1_id === searchedPlayer.id || m.player2_id === searchedPlayer.id) &&
            m.winner_id !== null &&
            !m.player1_id?.startsWith('BYE_') &&
            !m.player2_id?.startsWith('BYE_')
        ).sort((a, b) => {
            return a.status === 'playing' ? -1 : 1;
        });

        return { upcoming, history };
    }, [searchedPlayer, matches]);

    function getPlayerName(id: string | null) {
        if (!id) return 'Đang chờ...';
        if (id.startsWith('BYE_')) return '(Bye)';
        const p = players.find(p => p.id === id);
        return p ? p.name : 'Unknown';
    }

    return (
        <div style={{ padding: '0.5rem', background: '#1e1e1e', minHeight: '100vh', color: '#fff', fontFamily: 'sans-serif' }}>
            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '2rem', padding: '1rem 0', borderBottom: '1px solid #333' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: '#4CAF50' }}>{tournament.name}</h1>
                <span className={`badge badge-${tournament.status}`} style={{ fontSize: '0.85rem' }}>
                    {tournament.status === 'completed' ? 'Đã kết thúc' : tournament.status === 'active' ? 'Đang diễn ra' : 'Sơ bộ'}
                </span>
            </div>

            {/* Podium */}
            {results && <PodiumBanner results={results} />}

            {/* Live Matches */}
            {liveMatches.length > 0 && (
                <div style={{ marginBottom: '2rem', background: '#2a2a2a', padding: '1rem', borderRadius: '8px', border: '1px solid #ef4444' }}>
                   <h2 style={{ fontSize: '1.1rem', color: '#ef4444', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                       <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', animation: 'pulse 1.5s infinite' }}></div>
                       TRỰC TIẾP ({liveMatches.length})
                   </h2>
                   <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                       {liveMatches.map(m => {
                           const t = tables.find(tb => tb.id === m.table_id);
                           return (
                               <div key={m.id} style={{ background: '#333', padding: '1rem', borderRadius: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                   <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1 }}>
                                       <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                                           <span>{getPlayerName(m.player1_id)}</span>
                                           <span style={{ color: '#4CAF50' }}>{m.score1}</span>
                                       </div>
                                       <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                                           <span>{getPlayerName(m.player2_id)}</span>
                                           <span style={{ color: '#4CAF50' }}>{m.score2}</span>
                                       </div>
                                   </div>
                                   <div style={{ marginLeft: '1rem', paddingLeft: '1rem', borderLeft: '1px solid #555', color: '#aaa', fontSize: '0.85rem', textAlign: 'center', minWidth: '50px' }}>
                                       {t?.name || 'Bàn ?'}
                                   </div>
                               </div>
                           );
                       })}
                   </div>
                </div>
            )}

            {/* Search */}
            <div style={{ marginBottom: '2rem' }}>
                <div style={{ position: 'relative' }}>
                    <Search size={18} color="#aaa" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input 
                        type="text" 
                        placeholder="Nhập tên cơ thủ để tìm trận..." 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 2.5rem', borderRadius: '8px', border: '1px solid #444', background: '#2a2a2a', color: '#fff', fontSize: '1rem', outline: 'none' }}
                    />
                </div>
                
                {searchQuery.trim() && !searchedPlayer && (
                    <div style={{ padding: '1rem', color: '#888', textAlign: 'center' }}>Không tìm thấy cơ thủ nào khớp tên</div>
                )}

                {searchedPlayer && (
                    <div style={{ marginTop: '1rem', background: '#2a2a2a', padding: '1rem', borderRadius: '8px', border: '1px solid #4CAF50' }}>
                        <h3 style={{ color: '#4CAF50', marginBottom: '1rem', borderBottom: '1px solid #333', paddingBottom: '0.5rem' }}>Trạng thái: {searchedPlayer.name}</h3>
                        
                        {playerMatches.upcoming ? (
                            <div style={{ marginBottom: '1.5rem' }}>
                                <div style={{ fontSize: '0.85rem', color: '#aaa', marginBottom: '0.4rem' }}>TRẬN TIẾP THEO</div>
                                <div style={{ background: '#333', padding: '1rem', borderRadius: '4px', borderLeft: '3px solid #efa144' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>vs {getPlayerName(playerMatches.upcoming.player1_id === searchedPlayer.id ? playerMatches.upcoming.player2_id : playerMatches.upcoming.player1_id)}</span>
                                        <span style={{ fontSize: '0.85rem', color: '#efa144', background: 'rgba(239, 161, 68, 0.1)', padding: '0.3rem 0.6rem', borderRadius: '4px', fontWeight: 600 }}>Chờ xếp bàn</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                           tournament.status !== 'completed' && <div style={{ color: '#888', fontSize: '0.9rem', marginBottom: '1.5rem', fontStyle: 'italic' }}>Khung chờ trống. Đang chờ kết quả vòng trước hoặc đã bị loại.</div>
                        )}

                        {playerMatches.history.length > 0 && (
                            <div>
                                <div style={{ fontSize: '0.85rem', color: '#aaa', marginBottom: '0.4rem' }}>LỊCH SỬ ĐÃ ĐẤU</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                   {playerMatches.history.map(m => {
                                       const isWin = m.winner_id === searchedPlayer.id;
                                       const opponentId = m.player1_id === searchedPlayer.id ? m.player2_id : m.player1_id;
                                       const myScore = m.player1_id === searchedPlayer.id ? m.score1 : m.score2;
                                       const oppScore = m.player1_id === searchedPlayer.id ? m.score2 : m.score1;
                                       return (
                                           <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#333', padding: '0.75rem', borderRadius: '4px', borderLeft: `3px solid ${isWin ? '#4CAF50' : '#ef4444'}` }}>
                                               <span style={{ color: '#ccc' }}>vs {getPlayerName(opponentId)}</span>
                                               <span style={{ fontWeight: 600, color: isWin ? '#4CAF50' : '#ef4444' }}>{myScore} - {oppScore} {isWin ? '(Thắng)' : '(Thua)'}</span>
                                           </div>
                                       );
                                   })}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Visual Bracket Wrapper */}
            <div>
                <h3 style={{ fontSize: '1.1rem', color: '#fff', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', paddingLeft: '0.5rem' }}><Trophy size={18} color="#4caf50" /> Toàn Cảnh Sơ Đồ</h3>
                <div style={{ overflowX: 'auto', background: '#242424', padding: '0', borderRadius: '8px', border: '1px solid #333' }}>
                   <BracketView tournamentId={tournament.id} matches={matches} players={players} tables={tables} readOnly={true} format={tournament.format} />
                </div>
            </div>
            
        </div>
    )
}
