'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings2 } from 'lucide-react';
import { updateTournamentInfo, type VenueOptions } from '@/app/actions';
import { ScheduleVenueFields, validateScheduleForm } from './ScheduleVenueFields';
import { CompetitionFields, validateCompetitionForm, type CompetitionDefaults } from './CompetitionFields';

/** Nút + cửa sổ "Sửa thông tin giải" (lịch, địa điểm, số cơ thủ tối đa, nội dung thi đấu). */
export function ScheduleEditor({
  tournamentId,
  options,
  defaults,
  competition,
  isRegistering,
  registeredCount,
}: {
  tournamentId: string;
  options: VenueOptions;
  defaults: { starts_at: string; ends_at: string; venue_id: string | null };
  competition: CompetitionDefaults;
  /** true khi giải còn "Đang ghi danh" → được sửa số tối đa + nội dung thi đấu */
  isRegistering: boolean;
  registeredCount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clientError = validateScheduleForm(formData) || (isRegistering ? validateCompetitionForm(formData, Math.max(2, registeredCount)) : null);
    if (clientError) {
      setError(clientError);
      return;
    }
    setPending(true);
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
      <button type="button" className="btn btn-secondary kudo-tap" onClick={() => { setError(null); setOpen(true); }}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <Settings2 size={16} /> Sửa thông tin giải
      </button>
      {open && (
        <div
          className="kudo-modal-overlay"
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}
          onClick={e => { if (e.target === e.currentTarget && !pending) setOpen(false); }}
        >
          <form onSubmit={handleSubmit} className="glass-panel kudo-modal" style={{ width: '100%', maxWidth: '620px', background: '#2e2e2e' }}>
            <h3 className="kudo-modal-head" style={{ fontSize: '1.2rem', marginBottom: '1rem', color: '#fff', fontWeight: 600 }}>Sửa thông tin giải</h3>
            <div className="kudo-modal-body" style={{ paddingBottom: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <ScheduleVenueFields options={options} defaults={defaults} disabled={pending} onChange={() => error && setError(null)} />
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem', color: '#f8fafc', fontSize: '1rem' }}>Số cơ thủ &amp; nội dung thi đấu</h4>
                <CompetitionFields defaults={competition} disabled={pending} locked={!isRegistering} registeredCount={registeredCount} onChange={() => error && setError(null)} />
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
