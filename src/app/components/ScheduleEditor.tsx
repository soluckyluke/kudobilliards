'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Settings2 } from 'lucide-react';
import { updateTournamentInfo, type VenueOptions } from '@/app/actions';
import { ScheduleVenueFields, validateScheduleForm } from './ScheduleVenueFields';
import { CompetitionFields, FieldErrorText, validateCompetitionForm, type CompetitionDefaults, type FieldError } from './CompetitionFields';

/** Nút + cửa sổ "Sửa thông tin giải" (lịch, địa điểm, số cơ thủ tối đa, nội dung thi đấu). */
export function ScheduleEditor({
  tournamentId,
  options,
  defaults,
  competition,
  isRegistering,
  registeredCount,
  tournamentName,
  thumbnailUrl,
  format,
  wildcardSlots,
  canEditFormat,
}: {
  tournamentId: string;
  options: VenueOptions;
  defaults: { starts_at: string; ends_at: string; venue_id: string | null };
  competition: CompetitionDefaults;
  /** true khi giải còn "Đang ghi danh" → được sửa số tối đa + nội dung thi đấu */
  isRegistering: boolean;
  registeredCount: number;
  tournamentName: string;
  thumbnailUrl: string | null;
  format: 'single_elimination' | 'double_elimination' | 'double_to_single_top4' | 'double_to_single_top16';
  wildcardSlots: number;
  canEditFormat: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [selectedFormat, setSelectedFormat] = useState(format);
  const [selectedWildcardSlots, setSelectedWildcardSlots] = useState(wildcardSlots);

  const hybrid = selectedFormat === 'double_to_single_top4' || selectedFormat === 'double_to_single_top16';

  const clearError = (field: string) => {
    setFieldErrors(e => (e[field] ? { ...e, [field]: undefined } : e));
    if (error) setError(null);
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clientErrors: FieldError[] = [
      ...(String(formData.get('name') || '').trim() ? [] : [{ field: 'name', message: 'Bạn cần nhập tên giải đấu' }]),
      ...validateScheduleForm(formData),
      ...(isRegistering ? validateCompetitionForm(formData, Math.max(2, registeredCount)) : []),
    ];
    if (clientErrors.length > 0) {
      setFieldErrors(Object.fromEntries(clientErrors.map(err => [err.field, err.message])));
      setError(null);
      return;
    }
    setPending(true);
    setFieldErrors({});
    setError(null);
    const res = await updateTournamentInfo(tournamentId, formData);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn btn-secondary kudo-tap" onClick={() => { setError(null); setFieldErrors({}); setSelectedFormat(format); setSelectedWildcardSlots(wildcardSlots); setOpen(true); }}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <Settings2 size={16} /> Sửa thông tin giải
      </button>
      {open && (
        <div
          className="kudo-modal-overlay"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}
          onClick={e => { if (e.target === e.currentTarget && !pending) setOpen(false); }}
        >
          <form onSubmit={handleSubmit} noValidate className="glass-panel kudo-modal" style={{ width: '100%', maxWidth: '620px', background: '#2e2e2e' }}>
            <h3 className="kudo-modal-head" style={{ fontSize: '1.2rem', marginBottom: '1rem', color: '#fff', fontWeight: 600 }}>Sửa thông tin giải</h3>
            <div className="kudo-modal-body" style={{ paddingBottom: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label htmlFor="edit_tournament_name" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>Tên giải đấu</label>
                <input id="edit_tournament_name" name="name" className="input-field" defaultValue={tournamentName} maxLength={200} disabled={pending} onChange={() => clearError('name')} style={fieldErrors.name ? { borderColor: '#ef4444' } : {}} />
                <FieldErrorText message={fieldErrors.name} />
              </div>
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label htmlFor="edit_tournament_thumbnail" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>Ảnh đại diện <span style={{ color: '#71717a', fontWeight: 400 }}>(không bắt buộc)</span></label>
                <label htmlFor="edit_tournament_thumbnail" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minHeight: '46px', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px dashed rgba(148,163,184,0.38)', background: 'rgba(15,23,42,0.36)', color: '#cbd5e1', cursor: pending ? 'not-allowed' : 'pointer' }}>
                  <ImagePlus size={18} style={{ color: '#38bdf8', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.82rem', overflowWrap: 'anywhere' }}>{thumbnailUrl ? 'Chọn ảnh mới để thay ảnh hiện tại' : 'Chọn ảnh đại diện'}</span>
                </label>
                <input id="edit_tournament_thumbnail" type="file" name="thumbnail" accept="image/jpeg,image/png,image/webp,image/gif" disabled={pending} style={{ display: 'none' }} />
                <small style={{ color: '#94a3b8' }}>JPG, PNG, WebP hoặc GIF · tối đa 3MB.</small>
              </div>
              <ScheduleVenueFields options={options} defaults={defaults} disabled={pending} errors={fieldErrors} onChange={clearError} />
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem', color: '#f8fafc', fontSize: '1rem' }}>Số cơ thủ &amp; nội dung thi đấu</h4>
                <CompetitionFields defaults={competition} disabled={pending} locked={!isRegistering} registeredCount={registeredCount} errors={fieldErrors} onChange={clearError} />
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem', color: '#f8fafc', fontSize: '1rem' }}>Thể lệ và Wild Card</h4>
                {canEditFormat ? <p style={{ margin: '0 0 0.65rem', color: '#94a3b8', fontSize: '0.82rem' }}>Có thể đổi thể lệ trước trận đầu tiên. Nếu đã có sơ đồ, hệ thống sẽ làm mới sơ đồ theo thể lệ mới.</p> : <p style={{ margin: '0 0 0.65rem', color: '#94a3b8', fontSize: '0.82rem' }}>Thể lệ đã khóa vì giải đã bắt đầu.</p>}
                <select name="format" className="input-field" value={selectedFormat} disabled={!canEditFormat || pending} onChange={e => { const next = e.target.value as typeof selectedFormat; setSelectedFormat(next); if (next === 'single_elimination' || next === 'double_elimination') setSelectedWildcardSlots(0); }} style={{ width: '100%' }}>
                  <option value="single_elimination">Loại trực tiếp – 1 mạng</option>
                  <option value="double_elimination">Loại trực tiếp kép – 2 mạng</option>
                  <option value="double_to_single_top4">2 mạng đến Top 8, sau đó 1 mạng</option>
                  <option value="double_to_single_top16">2 mạng đến Top 16, sau đó 1 mạng</option>
                </select>
                {hybrid && (
                  <select name="wildcard_slots" className="input-field" value={selectedWildcardSlots} disabled={!canEditFormat || pending} onChange={e => setSelectedWildcardSlots(Number(e.target.value))} style={{ width: '100%', marginTop: '0.65rem' }}>
                    <option value="0">Không có Wild Card</option>
                    <option value="1">1 suất Wild Card</option>
                    <option value="2">2 suất Wild Card</option>
                  </select>
                )}
              </div>
              {error && <p role="alert" style={{ color: '#f87171', margin: 0, fontWeight: 600 }}>⚠ {error}</p>}
            </div>
            <div className="kudo-modal-foot" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '1rem' }}>
              <button type="button" className="btn btn-secondary kudo-tap" disabled={pending} onClick={() => setOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-primary kudo-tap" disabled={pending}>{pending ? 'Đang lưu...' : 'Lưu'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
