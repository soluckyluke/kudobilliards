// Nhãn nội dung thi đấu "Pool 9 Bi • Phân hạng H-I • Phá luân phiên • Chạm 7" – giải cũ chưa khai báo: không hiện gì.
// Không dùng hook → dùng được trong server lẫn client component.
import { competitionLabel, type CompetitionFields } from '@/lib/tournament-meta';

export function CompetitionLabel({ tournament, fontSize = '0.82rem', tone = 'dark' }: { tournament: CompetitionFields; fontSize?: string; /** 'light' cho thẻ nền sáng (trang chủ) */ tone?: 'dark' | 'light' }) {
  const text = competitionLabel(tournament);
  if (!text) return null;
  return (
    <span className="kudo-competition" style={{
      alignSelf: 'flex-start',
      display: 'inline-block',
      maxWidth: '100%',
      padding: '0.15rem 0.5rem',
      borderRadius: '6px',
      background: tone === 'light' ? 'rgba(250,204,21,0.2)' : 'rgba(250,204,21,0.1)',
      border: `1px solid ${tone === 'light' ? 'rgba(161,98,7,0.35)' : 'rgba(250,204,21,0.3)'}`,
      color: tone === 'light' ? '#713f12' : '#fde68a',
      fontWeight: 500,
      fontSize,
      lineHeight: 1.3,
      overflowWrap: 'anywhere',
    }}>
      🎱 {text}
    </span>
  );
}
