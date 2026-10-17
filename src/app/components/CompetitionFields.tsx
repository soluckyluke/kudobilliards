'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';
import { BREAK_RULES, GAME_TYPES, MAX_PLAYERS_MAX, MAX_PLAYERS_MIN, RACE_TO_MAX, RACE_TO_MIN, RANK_ORDER } from '@/lib/tournament-meta';

/** Kiểm tra ở trình duyệt (server kiểm tra lại y hệt). Ô bị khóa (disabled) không gửi lên → bỏ qua. */
export function validateCompetitionForm(formData: FormData, minPlayers = MAX_PLAYERS_MIN): string | null {
  if (!formData.has('max_players')) return null; // đang khóa
  const max = Number(formData.get('max_players'));
  if (!formData.get('max_players') || !Number.isInteger(max) || max < MAX_PLAYERS_MIN || max > MAX_PLAYERS_MAX)
    return `Số cơ thủ tối đa phải từ ${MAX_PLAYERS_MIN} đến ${MAX_PLAYERS_MAX}`;
  if (max < minPlayers) return `Đã có ${minPlayers} cơ thủ đăng ký – số tối đa không được thấp hơn ${minPlayers}`;
  if (!formData.get('game_type')) return 'Bạn cần chọn nội dung thi đấu';
  if (!formData.get('rank_open')) {
    const from = String(formData.get('rank_from') || '');
    const to = String(formData.get('rank_to') || '');
    if (!from || !to) return 'Bạn cần chọn phân hạng (Từ hạng – Đến hạng) hoặc chọn Mở rộng';
    if (RANK_ORDER.indexOf(from as never) > RANK_ORDER.indexOf(to as never)) return '"Từ hạng" phải đứng trước hoặc bằng "Đến hạng"';
  }
  if (!formData.get('break_rule')) return 'Bạn cần chọn luật phá';
  const race = String(formData.get('race_to') || '');
  if (race && (!Number.isInteger(Number(race)) || Number(race) < RACE_TO_MIN || Number(race) > RACE_TO_MAX))
    return `Số ván chạm phải từ ${RACE_TO_MIN} đến ${RACE_TO_MAX}`;
  return null;
}

export type CompetitionDefaults = {
  max_players?: number | null;
  game_type?: string | null;
  rank_from?: string | null;
  rank_to?: string | null;
  break_rule?: string | null;
  race_to?: number | null;
};

const label = { display: 'block', marginBottom: '0.5rem', fontWeight: 500 } as const;

export function CompetitionFields({
  defaults,
  disabled,
  locked,
  registeredCount = 0,
  error,
  onChange,
}: {
  defaults?: CompetitionDefaults;
  disabled?: boolean;
  /** Giải đã bắt đầu: hiện giá trị nhưng khóa, không gửi lên server */
  locked?: boolean;
  registeredCount?: number;
  error?: string | null;
  onChange?: () => void;
}) {
  const hasRank = !!(defaults?.rank_from || defaults?.rank_to);
  const [rankOpen, setRankOpen] = useState(defaults ? !hasRank && !!defaults.game_type : false);
  const off = disabled || locked;
  const err = error ? { borderColor: '#ef4444' } : {};
  return (
    <fieldset disabled={off} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {locked && (
        <p style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', margin: 0, padding: '0.6rem 0.75rem', borderRadius: '8px', background: 'rgba(148,163,184,0.1)', border: '1px solid rgba(148,163,184,0.25)', color: '#cbd5e1', fontSize: '0.85rem' }}>
          <Lock size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
          Giải đã bắt đầu nên số cơ thủ tối đa và nội dung thi đấu đã khóa (sơ đồ nhánh đã xếp theo các thông tin này). Lịch và địa điểm vẫn sửa được.
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '0.75rem' }}>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="max_players" className="input-label" style={label}>Số cơ thủ tối đa</label>
          <input type="number" id="max_players" name="max_players" className="input-field" required min={Math.max(MAX_PLAYERS_MIN, registeredCount)} max={MAX_PLAYERS_MAX}
            defaultValue={defaults?.max_players ?? ''} placeholder="VD: 24" onChange={onChange} style={{ width: '100%', ...err }} />
          {registeredCount > 0 && <small style={{ color: '#94a3b8' }}>Đã có {registeredCount} cơ thủ đăng ký</small>}
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="game_type" className="input-label" style={label}>Nội dung thi đấu</label>
          <select id="game_type" name="game_type" className="input-field" required defaultValue={defaults?.game_type ?? ''} onChange={onChange} style={{ width: '100%', ...err }}>
            <option value="" disabled>Chọn nội dung...</option>
            {GAME_TYPES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </div>
      </div>

      <div className="input-group" style={{ marginBottom: 0 }}>
        <span className="input-label" style={label}>Phân hạng</span>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem', cursor: 'pointer', color: '#e2e8f0', minHeight: '32px' }}>
          <input type="checkbox" name="rank_open" value="1" checked={rankOpen} onChange={e => { setRankOpen(e.target.checked); onChange?.(); }} style={{ width: '18px', height: '18px' }} />
          Mở rộng (mọi hạng)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          <select aria-label="Từ hạng" name="rank_from" className="input-field" disabled={off || rankOpen} defaultValue={defaults?.rank_from ?? ''} onChange={onChange} style={{ width: '100%', minWidth: 0 }}>
            <option value="">Từ hạng...</option>
            {RANK_ORDER.map(r => <option key={r} value={r}>{`Hạng ${r}`}</option>)}
          </select>
          <select aria-label="Đến hạng" name="rank_to" className="input-field" disabled={off || rankOpen} defaultValue={defaults?.rank_to ?? ''} onChange={onChange} style={{ width: '100%', minWidth: 0 }}>
            <option value="">Đến hạng...</option>
            {RANK_ORDER.map(r => <option key={r} value={r}>{`Hạng ${r}`}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '0.75rem' }}>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="break_rule" className="input-label" style={label}>Luật phá</label>
          <select id="break_rule" name="break_rule" className="input-field" required defaultValue={defaults?.break_rule ?? ''} onChange={onChange} style={{ width: '100%', ...err }}>
            <option value="" disabled>Chọn luật phá...</option>
            {BREAK_RULES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="race_to" className="input-label" style={label}>Chạm (số ván thắng) <span style={{ color: '#71717a', fontWeight: 400 }}>– không bắt buộc</span></label>
          <input type="number" id="race_to" name="race_to" className="input-field" min={RACE_TO_MIN} max={RACE_TO_MAX} defaultValue={defaults?.race_to ?? ''} placeholder="VD: 7" onChange={onChange} style={{ width: '100%' }} />
        </div>
      </div>
      {error && <p style={{ color: '#ef4444', fontSize: '0.8rem', margin: '-0.5rem 0 0' }}>⚠ {error}</p>}
    </fieldset>
  );
}
