'use client';

import { Tournament, Match, PublicPlayer, Table, TournamentResults } from '@/app/actions';
import { BracketView } from './BracketView';
import { KudoBrandLogo } from './KudoBrandLogo';
import { PodiumBanner } from './PodiumBanner';
import Image from 'next/image';
import Link from 'next/link';
import { type ReactNode, useMemo, useState } from 'react';
import { CalendarDays, Info, MapPin, Search, ShieldCheck, Ticket, Trophy, UserCircle, Users } from 'lucide-react';
import { formatScheduleVN } from '@/lib/datetime';
import { formatVenueText, googleMapsUrl } from './TournamentScheduleInfo';
import { breakRuleLabel, gameTypeLabel, rankRangeLabel } from '@/lib/tournament-meta';
import { Building2 } from 'lucide-react';

type PublicTab = 'overview' | 'bracket' | 'top';
const PLAYERS_PER_PAGE = 20;
const DEFAULT_TOURNAMENT_THUMBNAIL = '/tournament-default.png';

export function PublicTournamentOverview({
  tournament,
  matches,
  players,
  tables,
  results = null,
}: {
  tournament: Tournament;
  matches: Match[];
  players: PublicPlayer[];
  tables: Table[];
  results?: TournamentResults | null;
}) {
  const [activeTab, setActiveTab] = useState<PublicTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [playerPage, setPlayerPage] = useState(1);

  const publicPlayers = useMemo(() => {
    return players
      .filter(player => !player.id.startsWith('BYE_'))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [players]);

  const venueText = formatVenueText(tournament);

  const filteredPlayers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return publicPlayers;
    return publicPlayers.filter(player => player.name.toLowerCase().includes(query));
  }, [publicPlayers, searchQuery]);

  const totalPlayerPages = Math.max(1, Math.ceil(filteredPlayers.length / PLAYERS_PER_PAGE));
  const safePlayerPage = Math.min(playerPage, totalPlayerPages);
  // Luôn render đủ danh sách; CSS (globals.css) chỉ ẩn dòng ngoài trang ở màn hình ≥1024px, dưới 1024px hiện tất cả + ẩn thanh phân trang.
  const pageStart = (safePlayerPage - 1) * PLAYERS_PER_PAGE;
  const pageEnd = pageStart + PLAYERS_PER_PAGE;
  const pagedCount = Math.max(0, Math.min(pageEnd, filteredPlayers.length) - pageStart);

  const liveMatches = useMemo(() => matches.filter(match => match.status === 'playing'), [matches]);

  const realtimeStandings = useMemo(() => {
    const realPlayers = players.filter(player => !player.id.startsWith('BYE_'));
    const playerById = new Map(realPlayers.map(player => [player.id, player]));
    const eventByPlayer = new Map<string, { player: PublicPlayer; score: number; source: string }>();

    const isDoubleQualificationDrop = (match: Match) => {
      return Boolean(
        match.bracket_type === 'winners' &&
        match.loser_drop_match_id &&
        (tournament.format === 'double_elimination' ||
          tournament.format === 'double_to_single_top4' ||
          tournament.format === 'double_to_single_top16') &&
        (match.phase || 'main') !== 'knockout'
      );
    };

    const getLoserId = (match: Match) => {
      if (!match.winner_id) return null;
      if (match.player1_id === match.winner_id) return match.player2_id;
      if (match.player2_id === match.winner_id) return match.player1_id;
      return null;
    };

    const getEliminationSource = (match: Match) => {
      if (match.bracket_type === 'wildcard') {
        return match.round === 2 ? 'Thua Play-in Wild Card' : 'Thua Wild Card';
      }
      if (match.bracket_type === 'losers') return 'Bị loại ở nhánh thua';
      if (match.bracket_type === 'grand_final') return 'Á quân';
      if ((match.phase || 'main') === 'knockout') return 'Bị loại ở vòng Top';
      return 'Bị loại';
    };

    const getEventScore = (match: Match) => {
      const phaseScore = (match.phase || 'main') === 'knockout' ? 3 : (match.phase || 'main') === 'qualification' ? 2 : 1;
      const bracketScore = match.bracket_type === 'grand_final'
        ? 4
        : match.bracket_type === 'winners'
          ? 3
          : match.bracket_type === 'losers'
            ? 2
            : 1;
      return phaseScore * 1_000_000 + bracketScore * 100_000 + match.round * 1_000 + match.position;
    };

    for (const match of matches) {
      if (!match.winner_id || match.winner_id.startsWith('BYE_')) continue;
      if (isDoubleQualificationDrop(match)) continue;

      const loserId = getLoserId(match);
      if (!loserId || loserId.startsWith('BYE_')) continue;

      const loser = playerById.get(loserId);
      if (!loser) continue;

      const score = getEventScore(match);
      const current = eventByPlayer.get(loserId);
      if (!current || score > current.score) {
        eventByPlayer.set(loserId, {
          player: loser,
          score,
          source: getEliminationSource(match),
        });
      }
    }

    const eliminated = Array.from(eventByPlayer.values()).sort((a, b) => a.score - b.score);
    const totalPlayers = realPlayers.length;
    const rankedEliminated = eliminated.map((event, index) => ({
      player: event.player,
      rank: totalPlayers - index,
      source: event.source,
    }));

    return {
      totalPlayers,
      activeCount: Math.max(0, totalPlayers - rankedEliminated.length),
      eliminated: rankedEliminated.sort((a, b) => a.rank - b.rank),
    };
  }, [matches, players, tournament.format]);

  const officialStandings = useMemo(() => {
    if (!results?.isComplete) return [];

    const usedPlayerIds = new Set<string>();
    const rows: Array<{ key: string; rankLabel: string; player: PublicPlayer; source: string }> = [];

    const addRow = (rankLabel: string, player: PublicPlayer | null | undefined, source: string) => {
      if (!player || usedPlayerIds.has(player.id)) return;
      usedPlayerIds.add(player.id);
      rows.push({ key: `${rankLabel}-${player.id}`, rankLabel, player, source });
    };

    addRow('Top 1', results.champion, 'Vô địch');
    addRow('Top 2', results.runnerUp, 'Á quân');
    for (const player of results.thirdPlace) {
      addRow('Đồng hạng 3', player, 'Hạng ba');
    }

    let fallbackRank = rows.filter(row => row.rankLabel === 'Đồng hạng 3').length > 1 ? 5 : rows.length + 1;
    for (const entry of realtimeStandings.eliminated) {
      if (usedPlayerIds.has(entry.player.id)) continue;
      const rank = Math.max(entry.rank, fallbackRank);
      addRow(`Top ${rank}`, entry.player, entry.source);
      fallbackRank = rank + 1;
    }

    return rows;
  }, [realtimeStandings.eliminated, results]);

  function getPlayerName(id: string | null) {
    if (!id) return 'Đang chờ...';
    if (id.startsWith('BYE_')) return '(Bye)';
    return players.find(player => player.id === id)?.name || 'Unknown';
  }

  function getFormatLabel() {
    if (tournament.format === 'single_elimination') return 'Loại trực tiếp - 1 mạng';
    if (tournament.format === 'double_elimination') return 'Loại trực tiếp kép - 2 mạng';
    if (tournament.format === 'double_to_single_top4') return '2 mạng đến Top 8';
    if (tournament.format === 'double_to_single_top16') return '2 mạng đến Top 16';
    return 'Thể lệ thi đấu';
  }

  function renderTournamentRules() {
    const game = gameTypeLabel(tournament.game_type);
    const hasRankInformation = Boolean(tournament.rank_from || tournament.rank_to || game);
    const primary = [
      game,
      hasRankInformation ? rankRangeLabel(tournament.rank_from, tournament.rank_to) : null,
      getFormatLabel(),
    ].filter(Boolean).join(' · ');
    const secondary = [
      breakRuleLabel(tournament.break_rule),
      tournament.race_to ? `Chạm ${tournament.race_to}` : null,
    ].filter(Boolean).join(' · ');

    return (
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: secondary ? '0.18rem' : 0, textAlign: 'left', overflowWrap: 'anywhere' }}>
        <span>{primary}</span>
        {secondary && <span style={{ color: '#7dd3fc', fontSize: '0.8rem', fontWeight: 500 }}>{secondary}</span>}
      </span>
    );
  }

  // Đang ghi danh + có số tối đa: "Đã đăng ký 15/24" + thanh tiến độ; còn lại: "24 cơ thủ"
  function renderPlayerCount() {
    const count = publicPlayers.length;
    const max = tournament.max_players;
    if (tournament.status !== 'draft' || !max) return `${count} cơ thủ`;
    const pct = Math.min(100, Math.round((count / max) * 100));
    return (
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.3rem', textAlign: 'left' }}>
        <span>
          <span style={{ fontWeight: 600 }}>{`${count}/${max}`}</span>
          <span style={{ color: '#94a3b8', fontWeight: 400 }}>{count >= max ? ' · Đã đủ' : ` · còn ${max - count} chỗ`}</span>
        </span>
        <span role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={max} aria-label={`Đã đăng ký ${count}/${max}`}
          style={{ display: 'block', width: '130px', height: '6px', borderRadius: '999px', background: 'rgba(148,163,184,0.25)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${pct}%`, borderRadius: '999px', background: count >= max ? '#f59e0b' : '#22c55e' }} />
        </span>
      </span>
    );
  }

  function getStatusLabel() {
    if (tournament.status === 'completed') return 'Đã kết thúc';
    if (tournament.status === 'active') return 'Đang diễn ra';
    return 'Đang ghi danh';
  }

  function getPublicRank(player: PublicPlayer) {
    return player.rank || 'Chưa cập nhật';
  }

  function renderRankBadge(player: PublicPlayer) {
    const rank = player.rank || 'N/A';
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '32px',
        height: '22px',
        padding: '0 0.45rem',
        borderRadius: '999px',
        background: player.rank ? 'rgba(14,165,233,0.16)' : 'rgba(148,163,184,0.12)',
        border: `1px solid ${player.rank ? 'rgba(56,189,248,0.34)' : 'rgba(148,163,184,0.2)'}`,
        color: player.rank ? '#7dd3fc' : '#94a3b8',
        fontSize: '0.72rem',
        fontWeight: 650,
        lineHeight: 1,
      }}>
        {rank}
      </span>
    );
  }

  function renderHeader() {
    const tabs: { id: PublicTab; label: string; short: string; icon: ReactNode }[] = [
      { id: 'overview', label: 'Thông tin chung', short: 'Thông tin', icon: <Info size={18} /> },
      { id: 'bracket', label: 'Sơ đồ giải đấu', short: 'Sơ đồ', icon: <Trophy size={18} /> },
      { id: 'top', label: 'Top cơ thủ', short: 'Top', icon: <Users size={18} /> },
    ];

    return (
      <>
        <header className="kudo-pub-header" style={{
          background: '#05070a',
          borderBottom: '1px solid rgba(148,163,184,0.22)',
          padding: '1rem clamp(1rem, 4vw, 3rem)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }} aria-label="Về trang chủ KudoBilliards">
            <KudoBrandLogo iconSize={22} fontSize="1.25rem" />
          </Link>

          <div style={{
            color: '#38bdf8',
            border: '1px solid rgba(56,189,248,0.36)',
            padding: '0.45rem 0.75rem',
            borderRadius: '4px',
            fontSize: '0.8rem',
            fontWeight: 650,
          }}>
            {getStatusLabel()}
          </div>
        </header>

        <nav className="kudo-pub-tabs" style={{
          background: '#0f2542',
          padding: '0.85rem clamp(1rem, 4vw, 3rem)',
          display: 'flex',
          justifyContent: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          borderBottom: '1px solid rgba(14,165,233,0.18)',
        }}>
          {tabs.map(tab => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className="kudo-pub-tab"
                aria-label={tab.label}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  minHeight: '40px',
                  borderRadius: '6px',
                  border: selected ? '1px solid rgba(125,211,252,0.72)' : '1px solid rgba(56,189,248,0.25)',
                  background: selected ? '#0ea5e9' : '#0b8fe8',
                  color: '#fff',
                  padding: '0.45rem 0.85rem',
                  fontWeight: 650,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  boxShadow: selected ? '0 8px 20px rgba(14,165,233,0.22)' : 'none',
                }}
              >
                {tab.icon}
                <span className="kudo-tab-full">{tab.label}</span>
                <span className="kudo-tab-short">{tab.short}</span>
              </button>
            );
          })}
        </nav>
      </>
    );
  }

  function renderPlayerTable() {
    return (
      <section className="kudo-card" style={{
        background: '#102947',
        border: '1px solid rgba(59,130,246,0.16)',
        borderRadius: '8px',
        padding: '0.85rem',
        minWidth: 0,
      }}>
        <h2 style={{
          color: '#1da1ff',
          textAlign: 'center',
          margin: '0 0 0.55rem',
          fontSize: 'clamp(1.05rem, 2.2vw, 1.35rem)',
          fontWeight: 700,
        }}>
          DANH SÁCH CƠ THỦ
        </h2>

        <div style={{ position: 'relative', width: '100%', maxWidth: '380px', margin: '0 0 0.65rem auto' }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
          <input
            type="text"
            placeholder="Nhập tên cơ thủ..."
            value={searchQuery}
            onChange={event => {
              setSearchQuery(event.target.value);
              setPlayerPage(1);
            }}
            className="kudo-player-search-input"
          />
        </div>

        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="kudo-player-table">
            <thead>
              <tr style={{ color: '#1da1ff', fontSize: '0.76rem', fontWeight: 600 }}>
                <th className="kudo-pt-stt" style={{ textAlign: 'center', padding: '0.38rem 0.45rem', borderBottom: '1px solid rgba(125,211,252,0.35)' }}>STT</th>
                <th style={{ textAlign: 'left', padding: '0.38rem 0.45rem', borderBottom: '1px solid rgba(125,211,252,0.35)' }}>Cơ thủ ({publicPlayers.length})</th>
                <th className="kudo-pt-rank" style={{ textAlign: 'center', padding: '0.38rem 0.45rem', borderBottom: '1px solid rgba(125,211,252,0.35)' }}>Hạng</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlayers.map((player, index) => (
                <tr key={player.id} className={index < pageStart || index >= pageEnd ? 'kudo-pt-offpage' : undefined} style={{ borderBottom: '1px solid rgba(125,211,252,0.25)' }}>
                  <td className="kudo-pt-stt" style={{ textAlign: 'center', padding: '0.38rem 0.45rem', color: '#f8fafc', fontSize: '0.78rem' }}>{index + 1}</td>
                  <td className="kudo-pt-name" style={{ padding: '0.38rem 0.45rem', color: '#f8fafc', fontWeight: 500, fontSize: '0.84rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.42rem', minWidth: 0, maxWidth: '100%' }}>
                      <UserCircle size={18} color="#93c5fd" style={{ flexShrink: 0 }} />
                      <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word', lineHeight: 1.3 }}>{player.name}</span>
                    </span>
                  </td>
                  <td className="kudo-pt-rank" style={{ textAlign: 'center', padding: '0.38rem 0.45rem' }}>{renderRankBadge(player)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {publicPlayers.length === 0 && (
            <div style={{ color: '#94a3b8', textAlign: 'center', padding: '1.25rem' }}>
              Chưa có cơ thủ nào ghi danh.
            </div>
          )}

          {publicPlayers.length > 0 && filteredPlayers.length === 0 && (
            <div style={{ color: '#94a3b8', textAlign: 'center', padding: '1.25rem' }}>
              Không tìm thấy cơ thủ phù hợp.
            </div>
          )}
        </div>

        {filteredPlayers.length > PLAYERS_PER_PAGE && (
          <div className="kudo-pt-pager" style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            marginTop: '0.75rem',
            color: '#cbd5e1',
            fontSize: '0.76rem',
            flexWrap: 'wrap',
          }}>
            <span>
              Trang {safePlayerPage}/{totalPlayerPages} · Hiển thị {pagedCount}/{filteredPlayers.length}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setPlayerPage(page => Math.max(1, page - 1))}
                disabled={safePlayerPage === 1}
                className="kudo-tap"
                style={{
                  minHeight: '34px',
                  minWidth: '56px',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid rgba(125,211,252,0.24)',
                  background: safePlayerPage === 1 ? 'rgba(148,163,184,0.08)' : 'rgba(14,165,233,0.16)',
                  color: safePlayerPage === 1 ? '#64748b' : '#dbeafe',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  cursor: safePlayerPage === 1 ? 'not-allowed' : 'pointer',
                }}
              >
                Trước
              </button>
              <button
                type="button"
                onClick={() => setPlayerPage(page => Math.min(totalPlayerPages, page + 1))}
                disabled={safePlayerPage === totalPlayerPages}
                className="kudo-tap"
                style={{
                  minHeight: '34px',
                  minWidth: '56px',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid rgba(125,211,252,0.24)',
                  background: safePlayerPage === totalPlayerPages ? 'rgba(148,163,184,0.08)' : 'rgba(14,165,233,0.16)',
                  color: safePlayerPage === totalPlayerPages ? '#64748b' : '#dbeafe',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  cursor: safePlayerPage === totalPlayerPages ? 'not-allowed' : 'pointer',
                }}
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  function renderOverviewTab() {
    return (
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))',
        gap: '1rem',
        alignItems: 'stretch',
      }}>
        <section className="kudo-card" style={{
          background: '#102947',
          border: '1px solid rgba(59,130,246,0.16)',
          borderRadius: '8px',
          padding: '0.85rem 1rem',
        }}>
          <div style={{
            aspectRatio: '16 / 8.6',
            borderRadius: '4px',
            background: `linear-gradient(135deg, rgba(14,165,233,0.18), rgba(15,23,42,0.42)), url("${tournament.thumbnail_url || DEFAULT_TOURNAMENT_THUMBNAIL}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            border: '1px solid rgba(226,232,240,0.14)',
            marginBottom: '0.75rem',
          }} />

          <div style={{
            padding: '0.65rem 0.75rem',
            marginBottom: '0.85rem',
            borderRadius: '6px',
            background: 'linear-gradient(135deg, rgba(14,165,233,0.18), rgba(15,23,42,0.24))',
            border: '1px solid rgba(125,211,252,0.22)',
          }}>
            <div style={{
              color: '#7dd3fc',
              fontSize: '0.65rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '0.2rem',
            }}>
              Tên giải đấu
            </div>
            <h1 style={{
              margin: 0,
              color: '#f8fafc',
              fontSize: 'clamp(1.05rem, 2.2vw, 1.35rem)',
              lineHeight: 1.25,
              fontWeight: 700,
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}>
              {tournament.name}
            </h1>
            <div style={{
              marginTop: '0.45rem',
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: '22px',
              padding: '0.15rem 0.52rem',
              borderRadius: '999px',
              background: 'rgba(14,165,233,0.16)',
              border: '1px solid rgba(56,189,248,0.26)',
              color: '#bfdbfe',
              fontSize: '0.68rem',
              fontWeight: 650,
            }}>
              {getStatusLabel()}
            </div>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            borderBottom: '1px solid rgba(125,211,252,0.26)',
            paddingBottom: '0.55rem',
            marginBottom: '0.75rem',
          }}>
            <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '0.98rem', fontWeight: 700 }}>Thông tin chi tiết</h2>
            <Info size={20} color="#e2e8f0" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {[
              { icon: <CalendarDays size={18} />, label: 'Thời gian diễn ra', value: <span style={{ textAlign: 'left', overflowWrap: 'anywhere' }}>{formatScheduleVN(tournament.starts_at, tournament.ends_at, 'long') ?? 'Chưa cập nhật lịch'}</span> },
              ...(tournament.club_name ? [{
                icon: <Building2 size={18} />,
                label: 'Đơn vị tổ chức',
                value: tournament.club_slug
                  ? <Link href={`/c/${tournament.club_slug}`} style={{ color: '#7dd3fc', textDecoration: 'underline', overflowWrap: 'anywhere', textAlign: 'left' }}>{tournament.club_name}</Link>
                  : <span style={{ overflowWrap: 'anywhere', textAlign: 'left' }}>{tournament.club_name}</span>,
              }] : []),
              ...(venueText ? [{
                icon: <MapPin size={18} />,
                label: 'Địa điểm',
                value: (
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.35rem', textAlign: 'left' }}>
                    <span style={{ overflowWrap: 'anywhere' }}>{venueText}</span>
                    <a
                      href={googleMapsUrl(tournament.venue_address!.trim())}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="kudo-tap"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.18rem 0.65rem', borderRadius: '999px', border: '1px solid rgba(56,189,248,0.4)', background: 'rgba(14,165,233,0.12)', color: '#7dd3fc', fontWeight: 500, fontSize: '0.76rem', textDecoration: 'none', alignSelf: 'flex-start' }}
                    >
                      🧭 Chỉ đường
                    </a>
                  </span>
                ),
              }] : []),
              { icon: <Users size={18} />, label: tournament.status === 'draft' && tournament.max_players ? 'Đã đăng ký' : 'Số cơ thủ', value: renderPlayerCount() },
              { icon: <Trophy size={18} />, label: 'Thể lệ thi đấu', value: renderTournamentRules() },
              { icon: <Ticket size={18} />, label: 'Wild Card dự phòng', value: <span style={{ textAlign: 'left', fontWeight: 500 }}>{`${tournament.wildcard_slots || 0} suất`}</span> },
              { icon: <ShieldCheck size={18} />, label: 'Trạng thái', value: <span style={{ textAlign: 'left', fontWeight: 500 }}>{getStatusLabel()}</span> },
            ].map((item, idx, arr) => (
              <div
                key={item.label}
                className="kudo-info-row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '170px 1fr',
                  gap: '0.75rem',
                  padding: '0.62rem 0',
                  borderBottom: idx < arr.length - 1 ? '1px solid rgba(148, 163, 184, 0.1)' : 'none',
                  lineHeight: 1.35,
                  alignItems: 'start',
                }}
              >
                {/* Khu vực 1: Trái (Icon + Nhãn) – cột cố định 170px */}
                <div className="kudo-info-left" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span style={{ color: '#0ea5e9', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>{item.icon}</span>
                  <span className="kudo-info-label" style={{ color: '#94a3b8', fontSize: '0.85rem', fontWeight: 400, whiteSpace: 'nowrap' }}>{item.label}</span>
                </div>

                {/* Khu vực 2: Phải (Giá trị căn lề trái – thẳng hàng) */}
                <div className="kudo-info-value" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', minWidth: 0, color: '#f1f5f9', fontSize: '0.88rem', fontWeight: 400, lineHeight: 1.35 }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {renderPlayerTable()}
      </div>
    );
  }

  function renderLiveMatches() {
    if (liveMatches.length === 0) return null;

    return (
      <div style={{
        marginBottom: '1rem',
        background: '#232833',
        padding: '0.7rem',
        borderRadius: '8px',
        border: '1px solid rgba(239,68,68,0.45)',
        boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          marginBottom: '0.55rem',
          flexWrap: 'wrap',
        }}>
          <h2 style={{ fontSize: '0.9rem', color: '#f87171', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#ef4444', animation: 'pulse 1.2s infinite', boxShadow: '0 0 10px rgba(239,68,68,0.8)' }} />
            TRỰC TIẾP ({liveMatches.length})
          </h2>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.32rem',
            minHeight: '24px',
            padding: '0.2rem 0.55rem',
            borderRadius: '999px',
            background: 'rgba(239,68,68,0.12)',
            border: '1px solid rgba(248,113,113,0.35)',
            color: '#fecaca',
            fontSize: '0.68rem',
            fontWeight: 650,
            textTransform: 'uppercase',
            animation: 'pulse 1.5s infinite',
          }}>
            <Image src="/live-broadcast.gif" alt="" width={16} height={16} unoptimized />
            Đang diễn ra
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.5rem' }}>
          {liveMatches.map(match => {
            const table = tables.find(item => item.id === match.table_id);
            return (
              <div key={match.id} style={{
                background: '#2c3442',
                padding: '0.55rem 0.65rem',
                borderRadius: '6px',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) auto',
                alignItems: 'center',
                gap: '0.6rem',
                border: '1px solid rgba(148,163,184,0.12)',
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem', minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontWeight: 500, fontSize: '0.78rem', lineHeight: 1.25 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getPlayerName(match.player1_id)}</span>
                    <span style={{ color: '#4ade80', fontWeight: 700, minWidth: '1.2rem', textAlign: 'right' }}>{match.score1}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontWeight: 500, fontSize: '0.78rem', lineHeight: 1.25 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getPlayerName(match.player2_id)}</span>
                    <span style={{ color: '#4ade80', fontWeight: 700, minWidth: '1.2rem', textAlign: 'right' }}>{match.score2}</span>
                  </div>
                </div>
                <div style={{
                  paddingLeft: '0.6rem',
                  borderLeft: '1px solid rgba(148,163,184,0.2)',
                  color: '#cbd5e1',
                  fontSize: '0.7rem',
                  textAlign: 'center',
                  minWidth: '42px',
                  fontWeight: 600,
                }}>
                  {table?.name || 'Bàn ?'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderBracketTab() {
    if (tournament.status === 'draft') {
      return (
        <section className="kudo-card" style={{
          background: '#102947',
          border: '1px solid rgba(59,130,246,0.16)',
          borderRadius: '8px',
          padding: '2.5rem 1.25rem',
          textAlign: 'center',
          maxWidth: '640px',
          margin: '1.5rem auto',
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'rgba(14,165,233,0.12)',
            border: '1px solid rgba(56,189,248,0.28)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '0.85rem',
          }}>
            <Trophy size={28} color="#38bdf8" />
          </div>
          <h2 style={{ margin: '0 0 0.45rem', color: '#1da1ff', fontSize: 'clamp(1.2rem, 3vw, 1.55rem)', fontWeight: 700 }}>
            Sơ đồ giải đấu
          </h2>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.2rem 0.65rem',
            borderRadius: '999px',
            background: 'rgba(14,165,233,0.14)',
            border: '1px solid rgba(56,189,248,0.28)',
            color: '#7dd3fc',
            fontSize: '0.76rem',
            fontWeight: 600,
            marginBottom: '0.85rem',
          }}>
            Đang ghi danh · Chưa chia nhánh
          </div>
          <p style={{ margin: 0, color: '#cbd5e1', lineHeight: 1.6, fontSize: '0.88rem' }}>
            Sơ đồ nhánh đấu sẽ được tự động hiển thị tại đây ngay sau khi ban tổ chức hoàn tất ghi danh và bấm bắt đầu giải.
          </p>
        </section>
      );
    }

    return (
      <>
        {renderLiveMatches()}
        <div>
          <h3 style={{ fontSize: '1.1rem', color: '#fff', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', paddingLeft: '0.5rem' }}>
            <Trophy size={18} color="#4caf50" /> Toàn cảnh sơ đồ
          </h3>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', background: '#242424', padding: '0', borderRadius: '8px', border: '1px solid #333' }}>
            <BracketView tournamentId={tournament.id} matches={matches} players={players} tables={tables} readOnly={true} format={tournament.format} />
          </div>
        </div>
      </>
    );
  }

  function renderTopTab() {
    const pendingLabel = realtimeStandings.activeCount > 1
      ? `Top 1-${realtimeStandings.activeCount}`
      : realtimeStandings.activeCount === 1
        ? 'Top 1'
        : null;

    if (results) {
      return (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <PodiumBanner results={results} />
          {results.isComplete ? renderOfficialRanking() : renderRealtimeRanking()}
        </div>
      );
    }

    return renderRealtimeRanking();

    function renderRealtimeRanking() {
      return (
        <section className="kudo-card" style={{ background: '#102947', border: '1px solid rgba(59,130,246,0.16)', borderRadius: '8px', padding: '0.85rem 1rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: '0.75rem',
            flexWrap: 'wrap',
          }}>
            <div>
              <h2 style={{ margin: 0, color: '#1da1ff', fontSize: 'clamp(1.15rem, 2.5vw, 1.45rem)', fontWeight: 700 }}>Top cơ thủ realtime</h2>
              <p style={{ margin: '0.25rem 0 0', color: '#cbd5e1', lineHeight: 1.4, fontSize: '0.84rem' }}>
                Bảng này cập nhật theo các trận đã có kết quả. Những vị trí còn thi đấu tiếp sẽ được giữ trạng thái chưa xác định.
              </p>
            </div>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: '26px',
              padding: '0.2rem 0.6rem',
              borderRadius: '999px',
              background: 'rgba(14,165,233,0.14)',
              border: '1px solid rgba(56,189,248,0.28)',
              color: '#bae6fd',
              fontSize: '0.72rem',
              fontWeight: 650,
              whiteSpace: 'nowrap',
            }}>
              {realtimeStandings.totalPlayers} cơ thủ
            </span>
          </div>

          <div style={{ display: 'grid', gap: '0.4rem' }}>
            {pendingLabel && (
              <div className="kudo-standings-row is-pending">
                <strong style={{ color: '#7dd3fc', fontSize: '0.82rem', fontWeight: 650 }}>{pendingLabel}</strong>
                <span style={{ minWidth: 0, fontWeight: 500 }}>Chưa xác định</span>
                <span style={{ color: '#64748b', textAlign: 'center', fontSize: '0.76rem' }}>-</span>
                <span className="kudo-standings-source">Đang thi đấu</span>
              </div>
            )}

            {realtimeStandings.eliminated.map(entry => (
              <div
                key={entry.player.id}
                className="kudo-standings-row"
              >
                <strong style={{ color: '#fbbf24', fontSize: '0.82rem', fontWeight: 650 }}>Top {entry.rank}</strong>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>
                  {entry.player.name}
                </span>
                <span style={{ textAlign: 'center' }}>{renderRankBadge(entry.player)}</span>
                <span className="kudo-standings-source">{entry.source}</span>
              </div>
            ))}

            {!pendingLabel && realtimeStandings.eliminated.length === 0 && (
              <div style={{ color: '#94a3b8', textAlign: 'center', padding: '1.25rem' }}>
                Chưa có dữ liệu xếp hạng.
              </div>
            )}
          </div>
        </section>
      );
    }

    function renderOfficialRanking() {
      return (
        <section className="kudo-card" style={{ background: '#102947', border: '1px solid rgba(59,130,246,0.16)', borderRadius: '8px', padding: '0.85rem 1rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            marginBottom: '0.75rem',
            flexWrap: 'wrap',
          }}>
            <div>
              <h2 style={{ margin: 0, color: '#1da1ff', fontSize: 'clamp(1.15rem, 2.5vw, 1.45rem)', fontWeight: 700 }}>Bảng xếp hạng chung cuộc</h2>
              <p style={{ margin: '0.25rem 0 0', color: '#cbd5e1', lineHeight: 1.4, fontSize: '0.84rem' }}>
                Danh sách top cơ thủ sau khi giải đấu đã xác định kết quả cuối cùng.
              </p>
            </div>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: '26px',
              padding: '0.2rem 0.6rem',
              borderRadius: '999px',
              background: 'rgba(34,197,94,0.14)',
              border: '1px solid rgba(74,222,128,0.28)',
              color: '#bbf7d0',
              fontSize: '0.72rem',
              fontWeight: 650,
              whiteSpace: 'nowrap',
            }}>
              Đã kết thúc
            </span>
          </div>

          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table className="kudo-official-table">
              <thead>
                <tr style={{ color: '#7dd3fc', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                  <th style={{ textAlign: 'left', padding: '0.45rem 0.6rem', borderBottom: '1px solid rgba(125,211,252,0.3)', width: '110px' }}>Thứ hạng</th>
                  <th style={{ textAlign: 'left', padding: '0.45rem 0.6rem', borderBottom: '1px solid rgba(125,211,252,0.3)' }}>Cơ thủ</th>
                  <th style={{ textAlign: 'center', padding: '0.45rem 0.6rem', borderBottom: '1px solid rgba(125,211,252,0.3)', width: '70px' }}>Hạng</th>
                  <th style={{ textAlign: 'right', padding: '0.45rem 0.6rem', borderBottom: '1px solid rgba(125,211,252,0.3)', width: '130px' }}>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {officialStandings.map((entry, index) => {
                  const isMedal = index < 4;
                  return (
                    <tr key={entry.key} style={{
                      borderBottom: '1px solid rgba(125,211,252,0.18)',
                      background: isMedal ? 'rgba(251,191,36,0.06)' : 'transparent',
                    }}>
                      <td style={{ padding: '0.45rem 0.6rem', color: isMedal ? '#fbbf24' : '#bfdbfe', fontWeight: 650, fontSize: '0.82rem' }}>
                        {entry.rankLabel}
                      </td>
                      <td style={{ padding: '0.45rem 0.6rem', color: '#f8fafc', fontWeight: 500, fontSize: '0.82rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                          <UserCircle size={18} color={isMedal ? '#fbbf24' : '#93c5fd'} />
                          <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{entry.player.name}</span>
                        </span>
                      </td>
                      <td style={{ padding: '0.45rem 0.6rem', color: '#dbeafe', textAlign: 'center', fontSize: '0.78rem' }}>
                        {renderRankBadge(entry.player)}
                      </td>
                      <td style={{ padding: '0.45rem 0.6rem', color: '#94a3b8', textAlign: 'right', fontSize: '0.76rem', fontWeight: 400 }}>
                        {entry.source}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {officialStandings.length === 0 && (
            <div style={{ color: '#94a3b8', textAlign: 'center', padding: '1.25rem' }}>
              Chưa có dữ liệu xếp hạng chung cuộc.
            </div>
          )}
        </section>
      );
    }

  }

  return (
    <div style={{ background: 'var(--bg-color)', minHeight: '100vh', color: '#fff', fontFamily: 'inherit' }}>
      {renderHeader()}

      <main className="kudo-pub-main" style={{ padding: '1.5rem clamp(1rem, 4vw, 3rem)', maxWidth: '1480px', margin: '0 auto' }}>
        {activeTab === 'overview' && renderOverviewTab()}
        {activeTab === 'bracket' && renderBracketTab()}
        {activeTab === 'top' && renderTopTab()}
      </main>
    </div>
  );
}
