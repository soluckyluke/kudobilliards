'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock } from 'lucide-react';
import { updateTournamentSchedule, type VenueOptions } from '@/app/actions';
import { ScheduleVenueFields, validateScheduleForm } from './ScheduleVenueFields';

export function ScheduleEditor({
  tournamentId,
  options,
  defaults,
}: {
  tournamentId: string;
  options: VenueOptions;
  defaults: { starts_at: string; ends_at: string; venue_id: string | null };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clientError = validateScheduleForm(formData);
    if (clientError) {
      setError(clientError);
      return;
    }
    setPending(true);
    setError(null);
    const res = await updateTournamentSchedule(tournamentId, formData);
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
        <CalendarClock size={16} /> Sửa lịch &amp; địa điểm
      </button>
      {open && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}
          onClick={e => { if (e.target === e.currentTarget && !pending) setOpen(false); }}
        >
          <form onSubmit={handleSubmit} className="glass-panel kudo-modal" style={{ width: '100%', maxWidth: '560px', background: '#2e2e2e' }}>
            <h3 className="kudo-modal-head" style={{ fontSize: '1.2rem', marginBottom: '1rem', color: '#fff', fontWeight: 600 }}>Sửa lịch &amp; địa điểm</h3>
            <div className="kudo-modal-body" style={{ paddingBottom: '0.5rem' }}>
              <ScheduleVenueFields options={options} defaults={defaults} disabled={pending} error={error} onChange={() => error && setError(null)} />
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
