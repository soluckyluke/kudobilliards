'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';
import { BREAK_RULES, GAME_TYPES, MAX_PLAYERS_MAX, MAX_PLAYERS_MIN, RACE_TO_MAX, RACE_TO_MIN, RANK_ORDER } from '@/lib/tournament-meta';

export type CompetitionField = 'max_players' | 'game_type' | 'rank' | 'break_rule' | 'race_to';
export type FieldError<F extends string = string> = { field: F; message: string };

/** Kiểm tra ở trình duyệt (server kiểm tra lại y hệt). Trả về MỌI lỗi, mỗi lỗi gắn với ô của nó. Ô bị khóa (disabled) không gửi lên → bỏ qua. */
export function validateCompetitionForm(formData: FormData, minPlayers = MAX_PLAYERS_MIN): FieldError<CompetitionField>[] {
  if (!formData.has('max_players')) return []; // đang khóa
  const errors: FieldError<CompetitionField>[] = [];
  const maxRaw = String(formData.get('max_players') || '').trim();
  const max = Number(maxRaw);
  if (!maxRaw)
    errors.push({ field: 'max_players', message: 'Bạn cần nhập số cơ thủ tối đa' });
  else if (!Number.isInteger(max) || max < MAX_PLAYERS_MIN || max > MAX_PLAYERS_MAX)
    errors.push({ field: 'max_players', message: `Số cơ thủ tối đa phải từ ${MAX_PLAYERS_MIN} đến ${MAX_PLAYERS_MAX}` });
  else if (max < minPlayers)
    errors.push({ field: 'max_players', message: `Đã có ${minPlayers} cơ thủ đăng ký – số tối đa không được thấp hơn ${minPlayers}` });
  if (!formData.get('game_type')) errors.push({ field: 'game_type', message: 'Bạn cần chọn nội dung thi đấu' });
  if (!formData.get('rank_open')) {
    const from = String(formData.get('rank_from') || '');
    const to = String(formData.get('rank_to') || '');
    if (!from || !to)
      errors.push({ field: 'rank', message: 'Bạn cần chọn phân hạng (Từ hạng – Đến hạng) hoặc chọn Mở rộng' });
    else if (RANK_ORDER.indexOf(from as never) > RANK_ORDER.indexOf(to as never))
      errors.push({ field: 'rank', message: '"Từ hạng" phải đứng trước hoặc bằng "Đến hạng"' });
  }
  if (!formData.get('break_rule')) errors.push({ field: 'break_rule', message: 'Bạn cần chọn luật phá' });
  const race = String(formData.get('race_to') || '');
  if (race && (!Number.isInteger(Number(race)) || Number(race) < RACE_TO_MIN || Number(race) > RACE_TO_MAX))
    errors.push({ field: 'race_to', message: `Số ván chạm phải từ ${RACE_TO_MIN} đến ${RACE_TO_MAX}` });
  return errors;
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
const errBorder = { borderColor: '#ef4444' } as const;

export function FieldErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <p style={{ color: '#ef4444', fontSize: '0.8rem', margin: '0.35rem 0 0' }}>⚠ {message}</p>;
}

export function CompetitionFields({
  defaults,
  disabled,
  locked,
  registeredCount = 0,
  errors = {},
  onChange,
}: {
  defaults?: CompetitionDefaults;
  disabled?: boolean;
  /** Giải đã bắt đầu: hiện giá trị nhưng khóa, không gửi lên server */
  locked?: boolean;
  registeredCount?: number;
  errors?: Partial<Record<CompetitionField, string>>;
  /** Gọi khi người dùng sửa một ô → form xóa lỗi của đúng ô đó */
  onChange?: (field: CompetitionField) => void;
}) {
  const hasRank = !!(defaults?.rank_from || defaults?.rank_to);
  const [rankOpen, setRankOpen] = useState(defaults ? !hasRank && !!defaults.game_type : false);
  const off = disabled || locked;
  const border = (field: CompetitionField) => (errors[field] ? errBorder : {});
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
          <input type="number" id="max_players" name="max_players" className="input-field" min={Math.max(MAX_PLAYERS_MIN, registeredCount)} max={MAX_PLAYERS_MAX}
            defaultValue={defaults?.max_players ?? ''} placeholder="VD: 24" onChange={() => onChange?.('max_players')} style={{ width: '100%', ...border('max_players') }} />
          {registeredCount > 0 && <small style={{ color: '#94a3b8' }}>Đã có {registeredCount} cơ thủ đăng ký</small>}
          <FieldErrorText message={errors.max_players} />
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="game_type" className="input-label" style={label}>Nội dung thi đấu</label>
          <select id="game_type" name="game_type" className="input-field" defaultValue={defaults?.game_type ?? ''} onChange={() => onChange?.('game_type')} style={{ width: '100%', ...border('game_type') }}>
            <option value="" disabled>Chọn nội dung...</option>
            {GAME_TYPES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
          <FieldErrorText message={errors.game_type} />
        </div>
      </div>

      <div className="input-group" style={{ marginBottom: 0 }}>
        <span className="input-label" style={label}>Phân hạng</span>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem', cursor: 'pointer', color: '#e2e8f0', minHeight: '32px' }}>
          <input type="checkbox" name="rank_open" value="1" checked={rankOpen} onChange={e => { setRankOpen(e.target.checked); onChange?.('rank'); }} style={{ width: '18px', height: '18px' }} />
          Mở rộng (mọi hạng)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          <select aria-label="Từ hạng" name="rank_from" className="input-field" disabled={off || rankOpen} defaultValue={defaults?.rank_from ?? ''} onChange={() => onChange?.('rank')} style={{ width: '100%', minWidth: 0, ...border('rank') }}>
            <option value="">Từ hạng...</option>
            {RANK_ORDER.map(r => <option key={r} value={r}>{`Hạng ${r}`}</option>)}
          </select>
          <select aria-label="Đến hạng" name="rank_to" className="input-field" disabled={off || rankOpen} defaultValue={defaults?.rank_to ?? ''} onChange={() => onChange?.('rank')} style={{ width: '100%', minWidth: 0, ...border('rank') }}>
            <option value="">Đến hạng...</option>
            {RANK_ORDER.map(r => <option key={r} value={r}>{`Hạng ${r}`}</option>)}
          </select>
        </div>
        <small style={{ display: 'block', marginTop: '0.4rem', color: '#94a3b8', fontSize: '0.75rem' }}>A là hạng cao nhất, K là hạng thấp nhất</small>
        <FieldErrorText message={errors.rank} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: '0.75rem' }}>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="break_rule" className="input-label" style={label}>Luật phá</label>
          <select id="break_rule" name="break_rule" className="input-field" defaultValue={defaults?.break_rule ?? ''} onChange={() => onChange?.('break_rule')} style={{ width: '100%', ...border('break_rule') }}>
            <option value="" disabled>Chọn luật phá...</option>
            {BREAK_RULES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <FieldErrorText message={errors.break_rule} />
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="race_to" className="input-label" style={label}>Chạm (số ván thắng) <span style={{ color: '#71717a', fontWeight: 400 }}>– không bắt buộc</span></label>
          <input type="number" id="race_to" name="race_to" className="input-field" min={RACE_TO_MIN} max={RACE_TO_MAX} defaultValue={defaults?.race_to ?? ''} placeholder="VD: 7" onChange={() => onChange?.('race_to')} style={{ width: '100%', ...border('race_to') }} />
          <FieldErrorText message={errors.race_to} />
        </div>
      </div>
    </fieldset>
  );
}
