'use client';

import { type Match, type PublicPlayer, type Table, type WildcardGroup, type TournamentFormat, type MatchPhase, resetAndRegenerateBracket, swapPlayers, type MatchAudit, getMatchAudits, updatePlayerName } from '@/app/actions';
import { updateMatch, startMatch, editMatchResult } from '@/app/actions-match';
import { useState, useMemo, useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, Shuffle, AlertTriangle, Clock, Edit2, Users, Check, X, Swords } from 'lucide-react';
import { WildCardModal } from '@/app/components/WildCardModal';
import { formatDateTimeVN, formatTimeVN } from '@/lib/datetime';
import { KnockoutSeedFields } from './KnockoutSeedFields';
import { changeKnockoutDraw } from '@/app/actions-knockout';
import { getKnockoutSlots, knockoutDrawLockReason } from '@/lib/knockout-draw';

const SLOT_BASE = 56; // Matching image scaling compactness

export function BracketView({ tournamentId, matches, players, tables = [], readOnly = false, format = 'double_elimination', wcGroups = [], availableLBSlots = 0 }: { tournamentId: string, matches: Match[], players: PublicPlayer[], tables?: Table[], readOnly?: boolean, format?: TournamentFormat, wcGroups?: WildcardGroup[], availableLBSlots?: number }) {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [score1, setScore1] = useState(0);
  const [score2, setScore2] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [drawPending, startDrawTransition] = useTransition();
  const [drawMessage, setDrawMessage] = useState<{ error?: string; warning?: string; success?: boolean } | null>(null);
  const drawInFlight = useRef(false);
  const dragClickUntil = useRef(0);
  const router = useRouter();
  const [auditLogs, setAuditLogs] = useState<MatchAudit[]>([]);
  const [editReason, setEditReason] = useState<string>('');
  
  // State for Player Name Editing
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editPlayerName, setEditPlayerName] = useState<string>('');
  const [showPlayerList, setShowPlayerList] = useState(false);
  const [startMatchError, setStartMatchError] = useState<string | null>(null);
  const [showWildCardModal, setShowWildCardModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [selectedHybridPhase, setSelectedHybridPhase] = useState<MatchPhase>(() =>
    matches.some(m => (m.phase || 'main') === 'knockout') ? 'knockout' : 'qualification'
  );
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
     if (selectedMatch && selectedMatch.winner_id) {
         getMatchAudits(selectedMatch.id).then(setAuditLogs).catch(() => {});
     } else {
         setAuditLogs([]);
     }
     setEditReason('');
  }, [selectedMatch]);

  const hybridKnockoutSize = format === 'double_to_single_top4' ? 8 : format === 'double_to_single_top16' ? 16 : null;
  const isHybridFormat = hybridKnockoutSize !== null;
  const hybridLabel = hybridKnockoutSize ? `Top ${hybridKnockoutSize}` : '';
  const hasHybridQualification = isHybridFormat && matches.some(m => (m.phase || 'main') === 'qualification');
  const hasHybridKnockout = isHybridFormat && matches.some(m => (m.phase || 'main') === 'knockout');
  const canSwitchHybridStages = hasHybridQualification && hasHybridKnockout;
  const visiblePhase: MatchPhase = isHybridFormat
    ? (canSwitchHybridStages ? selectedHybridPhase : (hasHybridKnockout ? 'knockout' : 'qualification'))
    : 'main';

  useEffect(() => {
     if (!isHybridFormat) return;
     if (!hasHybridQualification && hasHybridKnockout && selectedHybridPhase !== 'knockout') {
        setSelectedHybridPhase('knockout');
     } else if (hasHybridQualification && !hasHybridKnockout && selectedHybridPhase !== 'qualification') {
        setSelectedHybridPhase('qualification');
     }
  }, [isHybridFormat, hasHybridQualification, hasHybridKnockout, selectedHybridPhase]);

  const visibleMatches = useMemo(() => {
     if (!isHybridFormat) return matches;
     return matches.filter(m => (m.phase || 'main') === visiblePhase);
  }, [matches, isHybridFormat, visiblePhase]);
  const isHybridKnockout = isHybridFormat && visiblePhase === 'knockout';
  const knockoutLockReason = hybridKnockoutSize ? knockoutDrawLockReason(visibleMatches, hybridKnockoutSize) : null;
  const canEditKnockout = !readOnly && isHybridKnockout && !knockoutLockReason;
  const isDoubleLike = format === 'double_elimination' || (isHybridFormat && !isHybridKnockout);
  const isSingleLike = format === 'single_elimination' || isHybridKnockout;

  // Generate Match Numbers dynamically (sequentially by Bracket -> Round -> Position)
  const matchNumbers = useMemo(() => {
     const map = new Map<string, number>();
     let counter = 1;

     // Label winners bracket first
     const wbMatches = visibleMatches.filter(m => m.bracket_type === 'winners').sort((a, b) => a.round === b.round ? a.position - b.position : a.round - b.round);
     wbMatches.forEach(m => {
        const isBye = m.player1_id?.startsWith('BYE_') || m.player2_id?.startsWith('BYE_');
        if (!isBye) map.set(m.id, counter++);
     });

     // Label losers bracket
     const lbMatches = visibleMatches.filter(m => m.bracket_type === 'losers').sort((a, b) => a.round === b.round ? a.position - b.position : a.round - b.round);
     lbMatches.forEach(m => {
        const isBye = m.player1_id?.startsWith('BYE_') || m.player2_id?.startsWith('BYE_');
        if (!isBye) map.set(m.id, counter++);
     });

     // Label grand final
     const gfMatches = visibleMatches.filter(m => m.bracket_type === 'grand_final').sort((a, b) => a.round - b.round);
     gfMatches.forEach(m => {
        map.set(m.id, counter++);
     });

     return map;
  }, [visibleMatches]);

  const winnersMatches = visibleMatches.filter(m => m.bracket_type === 'winners');
  const losersMatches = visibleMatches.filter(m => m.bracket_type === 'losers');
  const gfMatches = visibleMatches.filter(m => m.bracket_type === 'grand_final');
  const wildcardMatches = format === 'double_elimination'
    ? matches.filter(m => m.bracket_type === 'wildcard')
    : isHybridFormat && visiblePhase === 'qualification'
      ? matches.filter(m => m.bracket_type === 'wildcard' && (m.phase || 'main') === 'qualification')
      : [];
  const canAddWildCard = !readOnly && (
    format === 'double_elimination' ||
    (isHybridFormat && !isHybridKnockout && availableLBSlots > 0)
  );
  const wildCardSlotLabel = isHybridFormat ? 'suất' : 'slot';

  function groupByRound(list: Match[]) {
     const grouped = list.reduce((acc, match) => {
        if (!acc[match.round]) acc[match.round] = [];
        acc[match.round].push(match);
        return acc;
     }, {} as Record<number, Match[]>);
     return grouped;
  }

  const winnersRoundsMap = groupByRound(winnersMatches);
  const losersRoundsMap = groupByRound(losersMatches);

  // Helper to get player with a fallback seed if it was an older tournament without seeds
  function getPlayer(id: string | null, positionHint: number = 0) {
      if (!id) return { name: '', seed: '', rank: null };
      if (id.startsWith('BYE_')) return { name: '(Bye)', seed: '', rank: null };
      const p = players.find(p => p.id === id);
      if (!p) return { name: '...', seed: '', rank: null };
      return { name: p.name, seed: p.seed ? p.seed.toString() : positionHint.toString(), rank: p.rank };
  }

  function handleMatchClick(match: Match) {
    if (readOnly || drawPending || performance.now() < dragClickUntil.current) return;
    const isByeMatch = match.player1_id?.startsWith('BYE_') || match.player2_id?.startsWith('BYE_');
    if (match.player1_id && match.player2_id && !isByeMatch) {
      setSelectedMatch(match);
      setScore1(match.score1 || 0);
      setScore2(match.score2 || 0);
      setSelectedTableId('');
    }
  }

  async function handleStartMatch() {
    if (!selectedMatch) return;
    setIsPending(true);
    setStartMatchError(null);
    const res = await startMatch(tournamentId, selectedMatch.id, selectedTableId || undefined) as any;
    setIsPending(false);
    if (res.error) {
       setStartMatchError(res.error);
    } else {
       setSelectedMatch(null);
       setStartMatchError(null);
    }
  }

  const hasDependentMatchesPlayed = useMemo(() => {
      if (!selectedMatch || !selectedMatch.winner_id) return false;
      const next1 = matches.find(m => m.id === selectedMatch.next_match_id);
      const next2 = matches.find(m => m.id === selectedMatch.loser_drop_match_id);
      if (next1 && (next1.status === 'playing' || next1.score1 > 0 || next1.score2 > 0 || next1.winner_id)) return true;
      if (next2 && (next2.status === 'playing' || next2.score1 > 0 || next2.score2 > 0 || next2.winner_id)) return true;
      return false;
  }, [selectedMatch, matches]);

  async function handleSaveResult(winnerId: string) {
    if (!selectedMatch) return;
    setIsPending(true);
    if (selectedMatch.winner_id) {
       // Edit Mode
       if (!editReason || editReason.trim() === '') {
          alert('Vui lòng nhập lý do chỉnh sửa!');
          setIsPending(false);
          return;
       }
       const res = await editMatchResult(tournamentId, selectedMatch.id, score1, score2, winnerId, editReason) as any;
       if (res && res.error) {
           alert(res.error);
           setIsPending(false);
           return;
       }
    } else {
       const res = await updateMatch(tournamentId, selectedMatch.id, score1, score2, winnerId) as any;
       if (res && res.error) {
          alert(res.error);
          setIsPending(false);
          return;
       }
    }
    setIsPending(false);
    setSelectedMatch(null);
  }

  async function handleShuffle() {
     if (!confirm("Bạn có chắc muốn xáo trộn lại nhánh thi đấu? Tất cả cặp đấu sẽ được tạo lại.")) return;
     setIsPending(true);
     const res = await resetAndRegenerateBracket(tournamentId) as any;
     setIsPending(false);
     if (res && res.error) {
        alert(res.error);
     }
  }

  function handleKnockoutDraw(mode: 'random' | 'manual', sourceId?: string, targetId?: string) {
    if (!canEditKnockout || isPending || drawPending || drawInFlight.current) return;
    drawInFlight.current = true;
    setDrawMessage(null);
    setSelectedMatch(null);
    const expectedSlots = getKnockoutSlots(visibleMatches);
    startDrawTransition(async () => {
      try {
        const result = await changeKnockoutDraw(tournamentId, { mode, expectedSlots, sourceId, targetId });
        setDrawMessage(result);
        router.refresh();
      } catch {
        setDrawMessage({ error: 'Không thể xác nhận cập nhật. Vui lòng tải lại trang để kiểm tra sơ đồ.' });
      } finally {
        drawInFlight.current = false;
      }
    });
  }

  async function handleSavePlayerName(playerId: string) {
     if (!editPlayerName.trim()) return;
     setIsPending(true);
     const res = await updatePlayerName(tournamentId, playerId, editPlayerName) as any;
     setIsPending(false);
     if (res && res.error) {
        alert(res.error);
     } else {
        setEditingPlayerId(null);
     }
  }

  function renderInlineRank(rank: string | null, compact = false) {
     if (!rank) return null;
     return (
        <span style={{
           display: 'inline-flex',
           alignItems: 'center',
           justifyContent: 'center',
           minWidth: compact ? '24px' : '30px',
           height: compact ? '18px' : '22px',
           padding: compact ? '0 0.35rem' : '0 0.45rem',
           borderRadius: '999px',
           background: 'rgba(14,165,233,0.16)',
           border: '1px solid rgba(56,189,248,0.34)',
           color: '#7dd3fc',
           fontSize: compact ? '0.68rem' : '0.75rem',
           fontWeight: 850,
           lineHeight: 1,
           flexShrink: 0,
        }}>
           {rank}
        </span>
     );
  }

  // Component rendering a specific player's row inside the match box
  function renderPlayerRow(playerId: string | null, playerStr: string, seed: string, rank: string | null, score: number, showScore: boolean, isWinner: boolean, isLoser: boolean, isTop: boolean, openingKnockout: boolean) {
      const isBye = playerId?.startsWith('BYE_');
      const isDraggable = (isHybridKnockout ? canEditKnockout && openingKnockout : canShuffle) && playerId && !isBye && !isPending && !drawPending;
      const isDraggingThis = draggingId === playerId;
      const isDragOver = dragOverId === playerId;
      const shouldShowRank = Boolean(rank && !isBye);

      return (
         <div 
            data-player-id={playerId ?? undefined}
            draggable={isDraggable ? true : undefined}
            title={isDraggable ? 'Kéo thả lên cơ thủ khác để hoán đổi vị trí' : undefined}
            onDragStart={(e) => {
               if (!isDraggable || !playerId) return;
               e.dataTransfer.setData('text/plain', playerId);
               e.dataTransfer.effectAllowed = 'move';
               dragClickUntil.current = Infinity;
               setDraggingId(playerId);
            }}
            onDragOver={(e) => {
               if (!isDraggable || !draggingId || draggingId === playerId) return;
               e.preventDefault();
               e.dataTransfer.dropEffect = 'move';
               setDragOverId(playerId);
            }}
            onDragLeave={() => {
               setDragOverId(null);
            }}
            onDrop={async (e) => {
               if (!isDraggable || !playerId) return;
               e.preventDefault();
               e.stopPropagation();
               setDragOverId(null);
               setDraggingId(null);
               const sourceId = e.dataTransfer.getData('text/plain');
               if (sourceId && sourceId === draggingId && sourceId !== playerId) {
                  if (isHybridKnockout) {
                     handleKnockoutDraw('manual', sourceId, playerId);
                     return;
                  }
                  setIsPending(true);
                  const res = await swapPlayers(tournamentId, sourceId, playerId) as any;
                  setIsPending(false);
                  if (res && res.error) {
                     alert(res.error);
                  }
               }
            }}
            onDragEnd={() => {
               dragClickUntil.current = performance.now() + 300;
               setDraggingId(null);
               setDragOverId(null);
            }}
            style={{
             display: 'flex',
             flex: 1,
             borderBottom: isTop ? '1px solid #4a4a4a' : 'none',
             background: isDragOver ? 'rgba(255,255,255,0.15)' : (isWinner ? '#4CAF50' : '#5a5a5a'), // Winner green overlay vs standard grey
             opacity: isLoser ? 0.6 : (isDraggingThis ? 0.3 : 1),
             cursor: isDraggable ? (isDraggingThis ? 'grabbing' : 'grab') : 'default'
         }}>
            <div style={{ 
               width: '28px', 
               display: 'flex', 
               alignItems: 'center', 
               justifyContent: 'center', 
               background: isWinner ? '#388E3C' : '#6b6b6b', // Darker area for seed
               color: '#fff',
               fontSize: '0.75rem',
               borderRight: '1px solid #4a4a4a',
            }}>
               {seed}
            </div>
            <div style={{
               flex: 1,
               padding: '0 6px 0 8px',
               display: 'flex',
               alignItems: 'center',
               gap: '4px',
               color: '#fff',
               fontSize: '11px',
               fontWeight: 500,
               letterSpacing: '-0.4px',
               overflow: 'hidden',
               whiteSpace: 'nowrap',
               textOverflow: 'ellipsis'
            }}>
               <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {playerStr}
               </span>
               {shouldShowRank && (
                  <span style={{
                     display: 'inline-flex',
                     alignItems: 'center',
                     justifyContent: 'center',
                     minWidth: '20px',
                     height: '16px',
                     padding: '0 4px',
                     borderRadius: '4px',
                     background: isWinner ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.24)',
                     border: '1px solid rgba(255,255,255,0.18)',
                     color: '#e0f2fe',
                     fontSize: '9px',
                     fontWeight: 800,
                     lineHeight: 1,
                     flexShrink: 0,
                  }}>
                     {rank}
                  </span>
               )}
            </div>
            <div style={{
               width: '24px',
               display: 'flex',
               alignItems: 'center',
               justifyContent: 'center',
               color: '#fff',
               fontSize: '0.85rem',
               fontWeight: 700,
               borderLeft: showScore ? '1px solid #4a4a4a' : 'none',
               background: isWinner ? '#388E3C' : 'transparent'
            }}>
               {showScore ? score : ''}
            </div>
         </div>
      );
  }

  function renderMatch(m: Match) {
      const isByeMatch = m.player1_id?.startsWith('BYE_') || m.player2_id?.startsWith('BYE_');
      const isSelectable = m.player1_id && m.player2_id && !isByeMatch;
      
      const p1Winner = m.winner_id !== null && m.winner_id === m.player1_id;
      const p2Winner = m.winner_id !== null && m.winner_id === m.player2_id;
      const hasWinner = m.winner_id !== null;
      const p1Loser = hasWinner && !p1Winner;
      const p2Loser = hasWinner && !p2Winner;
      
      const isPlaying = isSelectable && !hasWinner && m.status === 'playing';
      const isReadyWaiting = isSelectable && !hasWinner && m.status === 'waiting';
      const matchBorder = isPlaying
        ? '1px solid #ef4444'
        : isReadyWaiting
          ? '1px solid #38bdf8'
          : '1px solid transparent';
      const matchNum = matchNumbers.get(m.id);
      
      // Fallback pseudo-seed based on match position if seed is absent (for older brackets)
      let seedHint1 = m.round === 1 ? m.position * 2 + 1 : 0;
      let seedHint2 = m.round === 1 ? m.position * 2 + 2 : 0;
      
      const p1 = getPlayer(m.player1_id, seedHint1);
      const p2 = getPlayer(m.player2_id, seedHint2);

      const hasPlayed = m.score1 > 0 || m.score2 > 0 || hasWinner;

      return (
        <div style={{ position: 'relative', width: '200px' }}>
            <div 
              onClick={() => handleMatchClick(m)}
              className="match-block"
              data-match-id={m.id}
              style={{
                backgroundColor: '#5a5a5a',
                borderRadius: '4px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                padding: 0,
                cursor: isSelectable && !readOnly ? 'pointer' : 'default',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                height: '46px', /* Strict height */
                justifyContent: 'stretch',
                border: matchBorder
              }}
            >
              {renderPlayerRow(m.player1_id, p1.name, p1.seed, p1.rank, m.score1, hasPlayed, p1Winner, p1Loser, true, m.round === 1)}
              {renderPlayerRow(m.player2_id, p2.name, p2.seed, p2.rank, m.score2, hasPlayed, p2Winner, p2Loser, false, m.round === 1)}
            </div>
            
            {/* Match Number Label (overridding the connection line directly to the left) */}
            {matchNum && (
               <div style={{
                   position: 'absolute',
                   left: '-10px',
                   top: '50%',
                   transform: 'translate(-100%, -50%)',
                   color: '#aaa',
                   fontSize: '0.75rem',
                   background: '#2e2e2e', // Match body background to mask the structural line seamlessly
                   padding: '0 4px',
                   zIndex: 10,
                   textAlign: 'center',
                   whiteSpace: 'nowrap'
               }}>
                   {matchNum}
               </div>
            )}
            
            {/* Table Allocation Label */}
            {m.status === 'playing' && m.table_id && tables.find(t => t.id === m.table_id) && (
               <div style={{
                   position: 'absolute',
                   top: '-10px',
                   right: '12px',
                   color: '#fff',
                   fontSize: '0.65rem',
                   fontWeight: 700,
                   background: '#ef4444',
                   padding: '1px 8px',
                   borderRadius: '99px',
                   zIndex: 10,
                   whiteSpace: 'nowrap',
                   boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
                   border: '2px solid #2e2e2e'
               }}>
                   {tables.find(t => t.id === m.table_id)!.name}
               </div>
            )}
            
            {/* Status Dot */}
            {(isPlaying || isReadyWaiting) && (
               <div style={{
                   position: 'absolute',
                   top: '50%',
                   right: '8px',
                   transform: 'translateY(-50%)',
                   width: '6px',
                   height: '6px',
                   borderRadius: '50%',
                   backgroundColor: isPlaying ? '#ef4444' : '#38bdf8',
                   boxShadow: isPlaying ? '0 0 6px #ef4444' : '0 0 5px rgba(56,189,248,0.7)',
                   animation: isPlaying ? 'pulse 1.5s infinite' : 'none',
                   zIndex: 10
               }} />
            )}
        </div>
      );
  }

  function renderWinnersBracket() {
      const roundsList = Object.entries(winnersRoundsMap).sort((a,b) => parseInt(a[0]) - parseInt(b[0]));
      if (roundsList.length === 0) return null;
      
      const totalRounds = roundsList.length;
      const title = isHybridKnockout
        ? `${hybridLabel} loại trực tiếp`
        : isHybridFormat
          ? 'Vòng loại nhánh thắng'
          : format === 'single_elimination'
            ? 'Sơ đồ nhánh đấu'
            : 'Sơ đồ nhánh thắng';

      return (
         <div id="wb-section" style={{ marginBottom: '2rem' }}>
            <h2 style={{ paddingLeft: '2rem', marginBottom: '0.5rem', color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>
              {title}
            </h2>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {/* Header row for rounds */}
            <div style={{ display: 'flex', paddingLeft: '2rem', marginBottom: '1rem', background: '#363636', borderRadius: '4px', minWidth: 'max-content' }}>
               {roundsList.map(([roundNum]) => (
                  <div key={'header'+roundNum} style={{ width: '232px', textAlign: 'center', padding: '0.75rem 0', color: '#fff', fontSize: '0.9rem' }}>
                      Round {roundNum}
                  </div>
               ))}
            </div>

            <div style={{ display: 'flex', gap: '32px', paddingBottom: '0.5rem', paddingLeft: '2rem', minWidth: 'max-content' }}>
               {roundsList.map(([roundNum, roundMatches], roundIndex) => {
                  const slotHeight = SLOT_BASE * Math.pow(2, roundIndex);
                  const lineHeight = slotHeight / 2;

                  return (
                     <div key={roundNum} style={{ minWidth: '200px', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                           {roundMatches.map((m, matchIndex) => {
                              let connectionClass = 'node-connector ';
                              if (roundIndex > 0) connectionClass += 'connect-in ';
                              
                              if (roundIndex < totalRounds - 1) {
                                 if (matchIndex % 2 === 0) {
                                    connectionClass += 'connect-down ';
                                 } else {
                                    connectionClass += 'connect-up ';
                                 }
                              }

                              return (
                                 <div key={m.id} className={connectionClass} style={{ 
                                    height: `${slotHeight}px`, 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center',
                                    '--line-height': `${lineHeight}px` 
                                 } as any}>
                                    {renderMatch(m)}
                                 </div>
                              );
                           })}
                        </div>
                     </div>
                  );
               })}
            </div>
            </div>
         </div>
      );
  }

  function renderLosersBracket() {
      const roundsList = Object.entries(losersRoundsMap).sort((a,b) => parseInt(a[0]) - parseInt(b[0]));
      if (roundsList.length === 0) return null;
      
      const totalRounds = roundsList.length;

      return (
         <div id="lb-section" style={{ marginBottom: '2rem' }}>
             <h2 style={{ paddingLeft: '2rem', marginBottom: '0.5rem', color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>{isHybridFormat ? 'Vòng loại nhánh thua' : 'Sơ đồ nhánh thua'}</h2>
             <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
             {/* Header row for rounds */}
            <div style={{ display: 'flex', paddingLeft: '2rem', marginBottom: '1rem', background: '#363636', borderRadius: '4px', minWidth: 'max-content' }}>
               {roundsList.map(([roundNum]) => (
                  <div key={'header'+roundNum} style={{ width: '232px', textAlign: 'center', padding: '0.75rem 0', color: '#fff', fontSize: '0.9rem' }}>
                      LB Round {roundNum}
                  </div>
               ))}
            </div>

            <div style={{ display: 'flex', gap: '32px', paddingBottom: '0.5rem', paddingLeft: '2rem', minWidth: 'max-content' }}>
               {roundsList.map(([roundNum, roundMatches], roundIndex) => {
                  const power = Math.floor(roundIndex / 2);
                  const slotHeight = SLOT_BASE * Math.pow(2, power);
                  
                  return (
                     <div key={roundNum} style={{ minWidth: '200px', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                           {roundMatches.map((m, matchIndex) => {
                              let connectionClass = 'node-connector ';
                              if (roundIndex > 0) connectionClass += 'connect-in ';
                              
                              if (roundIndex < totalRounds - 1) {
                                 if (roundIndex % 2 === 1) {
                                    const lineHeight = slotHeight / 2;
                                    if (matchIndex % 2 === 0) {
                                       connectionClass += 'connect-down ';
                                    } else {
                                       connectionClass += 'connect-up ';
                                    }
                                    return (
                                       <div key={m.id} className={connectionClass} style={{ 
                                          height: `${slotHeight}px`, 
                                          display: 'flex', 
                                          alignItems: 'center', 
                                          justifyContent: 'center',
                                          '--line-height': `${lineHeight}px` 
                                       } as any}>
                                          {renderMatch(m)}
                                       </div>
                                    );
                                 } else {
                                    connectionClass += 'connect-straight ';
                                    return (
                                       <div key={m.id} className={connectionClass} style={{ 
                                          height: `${slotHeight}px`, 
                                          display: 'flex', 
                                          alignItems: 'center', 
                                          justifyContent: 'center'
                                       }}>
                                          {renderMatch(m)}
                                       </div>
                                    );
                                 }
                              } else {
                                 return (
                                    <div key={m.id} className={connectionClass} style={{ 
                                       height: `${slotHeight}px`, 
                                       display: 'flex', 
                                       alignItems: 'center', 
                                       justifyContent: 'center'
                                    }}>
                                       {renderMatch(m)}
                                    </div>
                                 );
                              }
                           })}
                        </div>
                     </div>
                  );
               })}
            </div>
            </div>
         </div>
      );
  }

  const matchStats = useMemo(() => {
     let total = 0, completed = 0, liveCount = 0;
     for (const m of visibleMatches) {
        const isBye = m.player1_id?.startsWith('BYE_') || m.player2_id?.startsWith('BYE_');
        if (isBye) continue; // Byes don't count towards physical matches to follow
        
        total++;
        if (m.winner_id) completed++;
        else if (m.status === 'playing') liveCount++;
     }
     return { total, completed, liveCount };
  }, [visibleMatches]);

  const canShuffle = useMemo(() => {
     if (readOnly) return false;
     return !matches.some(m => {
         const isP1Bye = m.player1_id?.startsWith('BYE_');
         const isP2Bye = m.player2_id?.startsWith('BYE_');
         const isRealMatch = !isP1Bye && !isP2Bye;
         
         if (m.status === 'playing') return true;
         if (isRealMatch && m.winner_id !== null) return true;
         return false;
     });
  }, [matches, readOnly]);

  function renderWildCardBracket() {
    if (wildcardMatches.length === 0) return null;

    // Group WC matches by wildcard_group_id
    const groups = new Map<string, Match[]>();
    for (const m of wildcardMatches) {
      const gid = m.wildcard_group_id || 'default';
      if (!groups.has(gid)) groups.set(gid, []);
      groups.get(gid)!.push(m);
    }

    // Find group label
    const getGroupLabel = (gid: string) => {
      const grp = wcGroups.find(g => g.id === gid);
      if (!grp && isHybridFormat && gid === 'default') return `Play-in tranh vé ${hybridLabel}`;
      return grp?.label || 'Wild Card';
    };

    // Get the LB round that the first WC of this group feeds into
    const getEntryLbRound = (groupMatches: Match[]) => {
      const firstWcMatch = groupMatches[0];
      if (!firstWcMatch?.next_match_id) return null;
      const lbMatch = matches.find(m => m.id === firstWcMatch.next_match_id);
      return lbMatch ? lbMatch.round : null;
    };

    return (
      <div style={{ marginBottom: '2rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          paddingLeft: '2rem',
          marginBottom: '0.75rem',
        }}>
          <h2 style={{ margin: 0, color: '#fff', fontSize: '1.1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Swords size={18} color="#eab308" /> Nhánh Wild Card
          </h2>
          <span style={{
            background: 'rgba(234,179,8,0.15)',
            color: '#fbbf24',
            border: '1px solid rgba(234,179,8,0.35)',
            borderRadius: '99px',
            fontSize: '0.72rem',
            fontWeight: 700,
            padding: '0.15rem 0.6rem',
            letterSpacing: '0.5px',
          }}>1 MẠNG</span>
        </div>

        {Array.from(groups.entries()).map(([gid, groupMatches]) => {
          const entryRound = getEntryLbRound(groupMatches);
          const isByeMatch = (m: Match) => m.player1_id?.startsWith('BYE_') || m.player2_id?.startsWith('BYE_');

          return (
            <div key={gid} style={{
              background: 'rgba(234,179,8,0.04)',
              border: '1px solid rgba(234,179,8,0.2)',
              borderRadius: '8px',
              padding: '1.25rem 1.5rem 1.25rem 2rem',
              marginBottom: '1rem',
            }}>
              {/* Group Header */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1rem',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.9rem' }}>
                    ⚔️ {getGroupLabel(gid)}
                  </span>
                  <span style={{ color: '#888', fontSize: '0.8rem' }}>
                    {groupMatches.filter(m => !isByeMatch(m)).length} trận
                  </span>
                </div>
                {entryRound && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    background: 'rgba(96,165,250,0.1)',
                    border: '1px solid rgba(96,165,250,0.25)',
                    borderRadius: '99px',
                    padding: '0.2rem 0.75rem',
                    color: '#93c5fd',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}>
                    Người thắng → Nhánh Thua LB Round {entryRound}
                  </div>
                )}
                {!entryRound && isHybridFormat && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    background: 'rgba(96,165,250,0.1)',
                    border: '1px solid rgba(96,165,250,0.25)',
                    borderRadius: '99px',
                    padding: '0.2rem 0.75rem',
                    color: '#93c5fd',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}>
                    {groupMatches.some(m => m.round === 2) ? `Người thắng → ${hybridLabel}` : 'Người thắng → Play-in'}
                  </div>
                )}
              </div>

              {/* WC Matches Grid */}
              <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', paddingBottom: '0.25rem' }}>
                {groupMatches.map(m => (
                  <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                    {renderMatch(m)}
                    {/* Arrow label below match */}
                    {m.winner_id && !m.winner_id.startsWith('BYE_') && (
                      <div style={{
                        fontSize: '0.72rem',
                        color: '#4ade80',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}>
                        ✅ {players.find(p => p.id === m.winner_id)?.name} → {isHybridFormat ? (m.round === 2 ? hybridLabel : 'Play-in') : 'LB'}
                      </div>
                    )}
                    {!m.winner_id && !isByeMatch(m) && m.player1_id && m.player2_id && (
                      <div style={{ fontSize: '0.7rem', color: '#888' }}>Chưa có kết quả</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="kudo-bv-root" style={{ display: 'flex', flexDirection: 'column', paddingBottom: '3rem', padding: readOnly ? '0.25rem' : '1rem', background: '#2e2e2e', minHeight: readOnly ? 'auto' : '100vh' }}>

      {canSwitchHybridStages && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: readOnly ? '0.75rem' : '1rem 1.25rem',
          marginBottom: readOnly ? '1rem' : '1.25rem',
          background: 'linear-gradient(135deg, rgba(15,23,42,0.96), rgba(17,24,39,0.92))',
          border: '1px solid rgba(148,163,184,0.18)',
          borderRadius: '8px',
          boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}>
            <div>
              <div style={{ color: '#fff', fontSize: readOnly ? '0.98rem' : '1.08rem', fontWeight: 800 }}>
                Sơ đồ theo chặng
              </div>
              <div style={{ color: '#94a3b8', fontSize: readOnly ? '0.76rem' : '0.84rem', marginTop: '0.2rem' }}>
                Xem lại vòng loại hoặc chuyển sang sơ đồ {hybridLabel} hiện tại.
              </div>
            </div>
            <div style={{
              display: 'inline-flex',
              gap: '0.35rem',
              padding: '0.3rem',
              background: 'rgba(15,23,42,0.9)',
              border: '1px solid rgba(148,163,184,0.18)',
              borderRadius: '999px',
              flexWrap: 'wrap',
            }}>
              {([
                { phase: 'qualification' as MatchPhase, title: 'Chặng 1', label: 'Vòng loại' },
                { phase: 'knockout' as MatchPhase, title: 'Chặng 2', label: hybridLabel },
              ]).map(stage => {
                const selected = visiblePhase === stage.phase;
                return (
                  <button
                    key={stage.phase}
                    type="button"
                    onClick={() => setSelectedHybridPhase(stage.phase)}
                    style={{
                      minHeight: readOnly ? '36px' : '42px',
                      padding: readOnly ? '0.35rem 0.75rem' : '0.45rem 1rem',
                      borderRadius: '999px',
                      border: selected ? '1px solid rgba(34,211,238,0.75)' : '1px solid transparent',
                      background: selected ? 'linear-gradient(135deg, rgba(14,165,233,0.95), rgba(20,184,166,0.92))' : 'transparent',
                      color: selected ? '#fff' : '#cbd5e1',
                      cursor: 'pointer',
                      fontWeight: 800,
                      fontSize: readOnly ? '0.78rem' : '0.86rem',
                      boxShadow: selected ? '0 8px 18px rgba(14,165,233,0.22)' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <span>{stage.title}</span>
                    <span style={{
                      color: selected ? 'rgba(255,255,255,0.86)' : '#94a3b8',
                      fontWeight: 700,
                    }}>
                      {stage.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Navigation */}
      {!readOnly && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', padding: '0.5rem 1rem', background: '#1e1e1e', borderBottom: '1px solid #333', flexWrap: 'wrap' }}>
          <span style={{ color: '#777', fontSize: '0.78rem', marginRight: '0.25rem' }}>Đến:</span>
          <button onClick={() => document.getElementById('wb-section')?.scrollIntoView({ behavior: 'smooth' })} style={{ padding: '0.35rem 0.85rem', minHeight: '44px', background: 'rgba(76,175,80,0.15)', color: '#4caf50', border: '1px solid rgba(76,175,80,0.35)', borderRadius: '4px', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem' }}>{isHybridKnockout ? hybridLabel : 'WB'}</button>
          {isDoubleLike && <button onClick={() => document.getElementById('lb-section')?.scrollIntoView({ behavior: 'smooth' })} style={{ padding: '0.35rem 0.85rem', minHeight: '44px', background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '4px', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem' }}>LB</button>}
          {gfMatches.length > 0 && <button onClick={() => document.getElementById('gf-section')?.scrollIntoView({ behavior: 'smooth' })} style={{ padding: '0.35rem 0.85rem', minHeight: '44px', background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '4px', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem' }}>GF</button>}
        </div>
      )}

      {/* Mobile swipe hint */}
      {!readOnly && isMobile && (
        <div style={{ textAlign: 'center', color: '#666', fontSize: '0.78rem', padding: '0.3rem', background: '#1a1a1a', borderBottom: '1px solid #252525' }}>
          👈 Vuốt ngang để xem đầy đủ nhánh đấu
        </div>
      )}

      {/* Tournament Match Progress Dashboard */}
      {!readOnly && (
      <div className="kudo-card kudo-bv-stats" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: '#363636', padding: '1rem 2rem', borderRadius: '4px', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>Tình Hình Trận Đấu</div>
              <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                 <div style={{ color: '#aaa', fontSize: '0.95rem' }}>Tổng số trận: <span style={{ color: '#fff', fontWeight: 600 }}>{matchStats.total}</span></div>
                 <div style={{ color: '#aaa', fontSize: '0.95rem' }}>Đã hoàn thành: <span style={{ color: '#4CAF50', fontWeight: 600 }}>{matchStats.completed}</span></div>
                 <div style={{ color: '#aaa', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    Đang diễn ra: 
                    <span style={{ color: '#ef4444', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                       {matchStats.liveCount > 0 && <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444', boxShadow: '0 0 4px #ef4444', animation: 'pulse 1.5s infinite' }}></span>}
                       {matchStats.liveCount}
                    </span>
                 </div>
                 
                 {isHybridKnockout && hybridKnockoutSize && (
                    <button type="button" onClick={() => handleKnockoutDraw('random')} disabled={!canEditKnockout || isPending || drawPending} className="btn btn-secondary kudo-tap" title={knockoutLockReason ?? 'Xáo trộn chặng 2 theo hạt giống đã chọn'} style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                       <Shuffle size={14} /> {drawPending ? 'Đang cập nhật...' : 'Xáo trộn'}
                    </button>
                 )}
                 {canShuffle && !isHybridKnockout && (
                    <button
                       onClick={handleShuffle}
                       disabled={isPending}
                       className="btn btn-secondary"
                       style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255,255,255,0.05)', marginLeft: '1rem' }}
                       title="Chức năng này xáo trộn lại hoàn toàn nhánh đấu. Chỉ có thể dùng khi giải chưa bắt đầu chơi."
                    >
                       <Shuffle size={14} /> Xáo trộn nhánh
                    </button>
                 )}
                 <button
                    onClick={() => setShowPlayerList(true)}
                    className="btn btn-secondary kudo-tap"
                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255,255,255,0.05)', marginLeft: canShuffle ? '0.5rem' : '1rem' }}
                 >
                    <Users size={14} /> Danh sách cơ thủ
                 </button>
                 {canAddWildCard && (
                    <button
                       id="btn-add-wildcard"
                       onClick={() => setShowWildCardModal(true)}
                       disabled={isPending}
                       className="btn kudo-tap"
                       style={{
                         padding: '0.25rem 0.75rem',
                         fontSize: '0.85rem',
                         display: 'flex',
                         alignItems: 'center',
                         gap: '0.4rem',
                         background: 'linear-gradient(135deg, rgba(234,179,8,0.2) 0%, rgba(239,68,68,0.15) 100%)',
                         border: '1px solid rgba(234,179,8,0.5)',
                         color: '#fbbf24',
                         fontWeight: 600,
                         marginLeft: '0.5rem',
                       }}
                       title="Thêm cơ thủ Wild Card vào giải đang chạy"
                    >
                       <Swords size={14} /> Thêm Wild Card
                       {availableLBSlots > 0 && (
                         <span style={{
                           background: 'rgba(234,179,8,0.3)',
                           borderRadius: '99px',
                           fontSize: '0.7rem',
                           padding: '0 0.4rem',
                           lineHeight: '1.4',
                         }}>{availableLBSlots} {wildCardSlotLabel}</span>
                       )}
                    </button>
                 )}
              </div>
          </div>
          {isHybridKnockout && drawMessage && (
             <div role={drawMessage.error ? 'alert' : 'status'} style={{ color: drawMessage.error ? '#fca5a5' : drawMessage.warning ? '#fcd34d' : '#86efac', fontSize: '0.85rem' }}>
                {drawMessage.error ?? drawMessage.warning ?? 'Đã cập nhật sơ đồ chặng 2.'}
             </div>
          )}
          {tables.length > 0 && (
          <div style={{ borderTop: '1px solid #4a4a4a', paddingTop: '1rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
             {tables.map(t => (
                <div key={t.id} style={{ padding: '0.25rem 0.75rem', borderRadius: '99px', fontSize: '0.85rem', background: '#2e2e2e', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.4rem', border: `1px solid ${t.status === 'playing' ? '#ef4444' : '#4CAF50'}` }}>
                   <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: t.status === 'playing' ? '#ef4444' : '#4CAF50' }}></span>
                   {t.name}
                </div>
             ))}
          </div>
          )}
      </div>
      )}

      {renderWinnersBracket()}
      {isDoubleLike && (
        <>
          <div style={{ margin: '2rem 0', borderTop: '2px dashed #444' }}></div>
          {renderLosersBracket()}
        </>
      )}
      
      {/* Wild Card Section */}
      {wildcardMatches.length > 0 && (
        <>
          <div style={{ margin: '2rem 0', borderTop: '2px dashed rgba(234,179,8,0.3)' }}></div>
          {renderWildCardBracket()}
        </>
      )}
      
      {/* Grand Finals Section */}
      {gfMatches.length > 0 && (
         <div id="gf-section" className="kudo-bv-gf" style={{ background: '#363636', padding: '2rem', borderRadius: '4px', overflowX: 'auto', marginTop: '2rem' }}>
            <h2 style={{ marginBottom: '1.5rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, fontSize: '1.2rem' }}>
               <Trophy size={18} /> {isSingleLike ? 'Trận chung kết' : 'Chung kết tổng'}
            </h2>
            <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap', alignItems: 'center', paddingLeft: '2rem', paddingTop: '1.5rem' }}>
                {gfMatches.map((m, idx) => (
                    <div key={m.id} className={idx === 0 && gfMatches.length > 1 ? "node-connector connect-straight" : ""} style={{ position: 'relative' }}>
                       {renderMatch(m)}
                    </div>
                ))}
                
                {/* Final Winner Plate */}
                {gfMatches[gfMatches.length - 1].winner_id && (
                    <div className="connect-in" style={{ position: 'relative' }}>
                        <div style={{ textAlign: 'center', background: '#4CAF50', padding: '0.75rem 1.5rem', borderRadius: '4px', boxShadow: '0 4px 6px rgba(0,0,0,0.3)' }}>
                            <Trophy size={28} color="#fff" style={{ margin: '0 auto 0.25rem' }} />
                            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.1rem', color: '#fff' }}>VÔ ĐỊCH</h3>
                            <p style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              {getPlayer(gfMatches[gfMatches.length - 1].winner_id).name}
                              {renderInlineRank(getPlayer(gfMatches[gfMatches.length - 1].winner_id).rank, true)}
                            </p>
                        </div>
                    </div>
                )}
            </div>
         </div>
      )}

      {/* Match Outcome Modal/Bar */}
      {selectedMatch && (
        <div className="kudo-sheet" style={{
          position: 'fixed',
          bottom: 0, left: 0, right: 0,
          background: '#1a1a1a',
          borderTop: '2px solid #444',
          padding: '1.5rem',
          zIndex: 50,
          boxShadow: '0 -4px 10px rgba(0,0,0,0.5)'
        }}>
          <div className="container kudo-sheet-inner" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', margin: '0 auto', maxWidth: '600px' }}>
            <div className="kudo-modal-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#fff', margin: 0 }}>Cập nhật điểm Trận {matchNumbers.get(selectedMatch.id)}</h3>
                {selectedMatch.table_id && (() => {
                  const tbl = tables.find(t => t.id === selectedMatch.table_id);
                  if (!tbl) return null;
                  const isPlaying = selectedMatch.status === 'playing';

                  const startTime = formatTimeVN(selectedMatch.started_at);
                  const endTime   = formatTimeVN(selectedMatch.ended_at);

                  let timeLabel = '';
                  if (startTime && endTime)   timeLabel = ` · Từ ${startTime} đến ${endTime}`;
                  else if (startTime)          timeLabel = ` · Bắt đầu ${startTime}`;

                  return (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.2rem 0.65rem',
                      borderRadius: '99px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      background: isPlaying ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.07)',
                      color: isPlaying ? '#ef4444' : '#aaa',
                      border: `1px solid ${isPlaying ? 'rgba(239,68,68,0.4)' : '#444'}`,
                      letterSpacing: '0.2px',
                    }}>
                      <span style={{
                        width: '6px', height: '6px', borderRadius: '50%',
                        backgroundColor: isPlaying ? '#ef4444' : '#666',
                        flexShrink: 0,
                        ...(isPlaying ? { animation: 'pulse 1.5s infinite', boxShadow: '0 0 4px #ef4444' } : {}),
                      }} />
                      {isPlaying ? 'Đang thi đấu tại' : 'Đã thi đấu tại'}: {tbl.name}{timeLabel}
                    </span>
                  );
                })()}
              </div>
              <button className="btn btn-secondary kudo-tap" style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', background: '#333', color: '#fff', border: '1px solid #555', flexShrink: 0 }} onClick={() => { setSelectedMatch(null); setStartMatchError(null); }}>Đóng</button>
            </div>
            
            <div className="kudo-modal-body">
            {selectedMatch.status === 'waiting' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center', padding: '1rem 0' }}>
                   <p style={{ color: '#aaa', fontSize: '0.95rem' }}>Trận đấu chưa bắt đầu. Vui lòng sắp xếp bàn thi đấu.</p>
                   {/* Inline error banner — replaces alert() */}
                   {startMatchError && (
                     <div style={{
                       display: 'flex',
                       alignItems: 'center',
                       gap: '0.6rem',
                       width: '100%',
                       padding: '0.75rem 1rem',
                       borderRadius: '8px',
                       background: 'rgba(239,68,68,0.15)',
                       border: '1px solid rgba(239,68,68,0.5)',
                       color: '#fca5a5',
                       fontSize: '0.9rem',
                       fontWeight: 500,
                     }}>
                       <AlertTriangle size={16} style={{ flexShrink: 0, color: '#ef4444' }} />
                       {startMatchError}
                     </div>
                   )}
                   <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100%' }}>
                      <select 
                         value={selectedTableId} 
                         onChange={(e) => { setSelectedTableId(e.target.value); setStartMatchError(null); }}
                         style={{ padding: '0.6rem 1rem', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '4px', fontSize: '0.9rem', outline: 'none' }}
                         disabled={isPending}
                      >
                         <option value="">-- Chọn bàn (Hệ thống tự động pick) --</option>
                         {tables.filter(t => t.status === 'available').map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                         ))}
                      </select>
                      <button 
                         className="btn btn-primary"
                         style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '0.6rem 2rem', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontSize: '1rem', minHeight: '44px' }}
                         onClick={handleStartMatch}
                         disabled={isPending}
                      >
                         {isPending ? 'Đang gửi...' : 'BẮT ĐẦU TRẬN'}
                      </button>
                   </div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {selectedMatch.winner_id && (
                        <div style={{ background: hasDependentMatchesPlayed ? 'rgba(239, 161, 68, 0.2)' : 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '4px', border: hasDependentMatchesPlayed ? '1px solid #efa144' : '1px solid #4a4a4a' }}>
                            {hasDependentMatchesPlayed && (
                                <div style={{ color: '#efa144', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                                    <AlertTriangle size={16} /> Cảnh báo: Đổi người thắng trận này sẽ tự động xóa mạch thi đấu vòng trong của người bị loại!
                                </div>
                            )}
                            <input 
                                type="text"
                                placeholder="Nhập lý do sửa kết quả vào đây (Bắt buộc)..."
                                value={editReason}
                                onChange={e => setEditReason(e.target.value)}
                                style={{ width: '100%', padding: '0.6rem', borderRadius: '4px', border: '1px solid #555', background: '#222', color: '#fff', outline: 'none' }}
                            />
                        </div>
                    )}
                    <div className="kudo-score-row">
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <label className="kudo-score-label" style={{ fontWeight: 500, fontSize: '0.9rem', color: '#aaa', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                           Điểm của 
                           {editingPlayerId === selectedMatch.player1_id ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                 <input 
                                    autoFocus
                                    type="text" 
                                    value={editPlayerName} 
                                    onChange={e => setEditPlayerName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSavePlayerName(selectedMatch.player1_id!)}
                                    style={{ padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid #555', background: '#222', color: '#fff', fontSize: '0.9rem', width: '130px' }}
                                 />
                                 <button onClick={() => handleSavePlayerName(selectedMatch.player1_id!)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#4CAF50', cursor: 'pointer', padding: '0.2rem' }}><Check size={16} /></button>
                                 <button onClick={() => setEditingPlayerId(null)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }}><X size={16} /></button>
                              </div>
                           ) : (
                              <div className="kudo-score-name" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                                 <strong style={{color:'#fff', display: 'inline-flex', alignItems: 'center', gap: '0.4rem'}}>
                                    {getPlayer(selectedMatch.player1_id).name}
                                    {renderInlineRank(getPlayer(selectedMatch.player1_id).rank, true)}
                                 </strong>
                                 {!selectedMatch.player1_id?.startsWith('BYE_') && (
                                    <button onClick={() => { setEditingPlayerId(selectedMatch.player1_id); setEditPlayerName(getPlayer(selectedMatch.player1_id).name); }} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', padding: 0 }} title="Sửa tên">
                                       <Edit2 size={14} />
                                    </button>
                                 )}
                              </div>
                           )}
                        </label>
                        <input 
                          type="number" 
                          style={{ padding: '0.5rem', fontSize: '1rem', border: '1px solid #555', backgroundColor: '#333', color: '#fff', borderRadius: '4px' }}
                          value={score1} 
                          onChange={e => setScore1(parseInt(e.target.value) || 0)} 
                          onFocus={e => e.target.select()}
                          min="0"
                        />
                        <button 
                          className="btn btn-primary kudo-score-confirm" 
                          style={{ padding: '0.6rem', fontSize: '0.9rem', background: '#4CAF50', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', minHeight: '44px' }}
                          onClick={() => handleSaveResult(selectedMatch.player1_id!)}
                          disabled={isPending || selectedMatch.player1_id?.startsWith('BYE_')}
                        >
                          XÁC NHẬN THẮNG
                        </button>
                      </div>
                      
                      <div className="kudo-score-vs" style={{ fontSize: '1.2rem', fontWeight: 700, color: '#666' }}>VS</div>
                      
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <label className="kudo-score-label" style={{ fontWeight: 500, fontSize: '0.9rem', color: '#aaa', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                           Điểm của 
                           {editingPlayerId === selectedMatch.player2_id ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                 <input 
                                    autoFocus
                                    type="text" 
                                    value={editPlayerName} 
                                    onChange={e => setEditPlayerName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSavePlayerName(selectedMatch.player2_id!)}
                                    style={{ padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid #555', background: '#222', color: '#fff', fontSize: '0.9rem', width: '130px' }}
                                 />
                                 <button onClick={() => handleSavePlayerName(selectedMatch.player2_id!)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#4CAF50', cursor: 'pointer', padding: '0.2rem' }}><Check size={16} /></button>
                                 <button onClick={() => setEditingPlayerId(null)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }}><X size={16} /></button>
                              </div>
                           ) : (
                              <div className="kudo-score-name" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                                 <strong style={{color:'#fff', display: 'inline-flex', alignItems: 'center', gap: '0.4rem'}}>
                                    {getPlayer(selectedMatch.player2_id).name}
                                    {renderInlineRank(getPlayer(selectedMatch.player2_id).rank, true)}
                                 </strong>
                                 {!selectedMatch.player2_id?.startsWith('BYE_') && (
                                    <button onClick={() => { setEditingPlayerId(selectedMatch.player2_id); setEditPlayerName(getPlayer(selectedMatch.player2_id).name); }} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', padding: 0 }} title="Sửa tên">
                                       <Edit2 size={14} />
                                    </button>
                                 )}
                              </div>
                           )}
                        </label>
                        <input 
                          type="number" 
                          style={{ padding: '0.5rem', fontSize: '1rem', border: '1px solid #555', backgroundColor: '#333', color: '#fff', borderRadius: '4px' }}
                          value={score2} 
                          onChange={e => setScore2(parseInt(e.target.value) || 0)} 
                          onFocus={e => e.target.select()}
                          min="0"
                        />
                        <button 
                          className="btn btn-primary kudo-score-confirm" 
                          style={{ padding: '0.6rem', fontSize: '0.9rem', background: '#4CAF50', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', minHeight: '44px' }}
                          onClick={() => handleSaveResult(selectedMatch.player2_id!)}
                          disabled={isPending || selectedMatch.player2_id?.startsWith('BYE_')}
                        >
                          XÁC NHẬN THẮNG
                        </button>
                      </div>
                    </div>

                    {auditLogs.length > 0 && (
                      <div style={{ marginTop: '1rem', borderTop: '1px solid #4a4a4a', paddingTop: '1rem' }}>
                          <h4 style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Clock size={14}/> Lịch sử chỉnh sửa hệ thống ({auditLogs.length})</h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '150px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                             {auditLogs.map(log => (
                                <div key={log.id} style={{ background: '#2a2a2a', padding: '0.75rem', borderRadius: '4px', fontSize: '0.85rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#888', marginBottom: '0.6rem' }}>
                                      <span>
                                        {formatDateTimeVN(log.created_at) ?? '—'}
                                      </span>
                                   </div>
                                   <div style={{ color: '#ddd', marginBottom: '0.4rem' }}>Lý do: <strong style={{color:'#fff'}}>{log.reason}</strong></div>
                                   <div style={{ color: '#aaa', marginTop: '0.2rem', fontFamily: 'monospace', fontSize: '0.9rem', background: '#222', padding: '0.5rem', borderRadius: '4px', border: '1px solid #333' }}>
                                      Tỉ số: {log.old_score1}-{log.old_score2} → {log.new_score1}-{log.new_score2}
                                   </div>
                                </div>
                             ))}
                          </div>
                      </div>
                    )}
                </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* Player List Modal */}
      {showPlayerList && (
         <div className="kudo-modal-overlay" style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100
          }}>
             <div className="glass-panel kudo-modal" style={{ width: '90%', maxWidth: '500px', background: '#2e2e2e', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                   <h3 style={{ fontSize: '1.2rem', color: '#fff', fontWeight: 600, margin: 0 }}>Danh sách cơ thủ ({players.filter(p => !p.id.startsWith('BYE_')).length})</h3>
                   <button onClick={() => setShowPlayerList(false)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer' }}><X size={20} /></button>
                </div>
                {canEditKnockout && <KnockoutSeedFields tournamentId={tournamentId} />}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', paddingRight: '0.5rem', flex: 1 }}>
                   {players.filter(p => !p.id.startsWith('BYE_')).map(p => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', border: '1px solid var(--glass-border)' }}>
                         {editingPlayerId === p.id ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                               <input 
                                  autoFocus
                                  type="text" 
                                  value={editPlayerName} 
                                  onChange={e => setEditPlayerName(e.target.value)}
                                  onKeyDown={e => e.key === 'Enter' && handleSavePlayerName(p.id)}
                                  style={{ flex: 1, padding: '0.4rem', borderRadius: '4px', border: '1px solid #555', background: '#222', color: '#fff', fontSize: '0.9rem' }}
                               />
                               <button onClick={() => handleSavePlayerName(p.id)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#4CAF50', cursor: 'pointer', padding: '0.2rem' }}><Check size={18} /></button>
                               <button onClick={() => setEditingPlayerId(null)} className="kudo-icon-btn" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }}><X size={18} /></button>
                            </div>
                         ) : (
                            <>
                               <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                  <span style={{ fontWeight: 500, fontSize: '0.95rem', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                                  <span style={{
                                     display: 'inline-flex',
                                     alignItems: 'center',
                                     justifyContent: 'center',
                                     minWidth: '34px',
                                     height: '24px',
                                     padding: '0 0.45rem',
                                     borderRadius: '999px',
                                     background: p.rank ? 'rgba(14,165,233,0.16)' : 'rgba(148,163,184,0.12)',
                                     border: `1px solid ${p.rank ? 'rgba(56,189,248,0.34)' : 'rgba(148,163,184,0.18)'}`,
                                     color: p.rank ? '#7dd3fc' : '#94a3b8',
                                     fontSize: '0.74rem',
                                     fontWeight: 800,
                                     flexShrink: 0,
                                  }}>
                                     {p.rank || 'N/A'}
                                  </span>
                               </div>
                               <button 
                                  onClick={() => { setEditingPlayerId(p.id); setEditPlayerName(p.name); }} 
                                  className="kudo-icon-btn"
                                  style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', padding: '0.2rem' }} 
                                  title="Sửa tên"
                               >
                                  <Edit2 size={16} />
                               </button>
                            </>
                         )}
                      </div>
                   ))}
                </div>
             </div>
          </div>
      )}

      {/* Wild Card Modal */}
      {showWildCardModal && (
          <WildCardModal
          tournamentId={tournamentId}
          availableLBSlots={availableLBSlots}
          format={format}
          onClose={() => setShowWildCardModal(false)}
        />
      )}
    </div>
  );
}
