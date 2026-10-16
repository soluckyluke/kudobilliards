'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteClubVenue, saveClubVenue, type ClubVenue } from '@/app/actions';

type Draft = { id: string; name: string; address: string };
const EMPTY: Draft = { id: '', name: '', address: '' };

export function VenueManager({ venues }: { venues: ClubVenue[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.name.trim() || !draft.address.trim()) {
      setError('Vui lòng nhập đủ tên cơ sở và địa chỉ.');
      return;
    }
    setPending(true);
    setError(null);
    const formData = new FormData();
    formData.set('id', draft.id);
    formData.set('name', draft.name);
    formData.set('address', draft.address);
    const res = await saveClubVenue(formData);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setDraft(null);
    router.refresh();
  }

  async function handleDelete(venue: ClubVenue) {
    if (venue.tournament_count > 0) {
      setError(`Không thể xóa "${venue.name}": đang có ${venue.tournament_count} giải tổ chức tại cơ sở này. Hãy đổi địa điểm các giải đó trước.`);
      return;
    }
    if (!confirm(`Xóa cơ sở "${venue.name}"?`)) return;
    setPending(true);
    setError(null);
    const res = await deleteClubVenue(venue.id);
    setPending(false);
    if (res.error) setError(res.error);
    else router.refresh();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {error && (
        <div style={{ padding: '0.8rem 1rem', backgroundColor: 'rgba(244, 67, 54, 0.1)', color: '#f87171', borderRadius: '6px', border: '1px solid rgba(244,67,54,0.5)' }}>{error}</div>
      )}

      {venues.length === 0 && !draft && (
        <p style={{ color: '#888', margin: 0 }}>Chưa có cơ sở nào khác. Giải sẽ mặc định tổ chức tại cơ sở chính.</p>
      )}

      {venues.map(venue => (
        <div key={venue.id} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'rgba(0,0,0,0.2)' }}>
          <div style={{ minWidth: 0, flex: '1 1 220px' }}>
            <div style={{ fontWeight: 700, color: '#f8fafc', overflowWrap: 'anywhere' }}>{venue.name}</div>
            <div style={{ color: '#aaa', fontSize: '0.9rem', marginTop: '0.2rem', overflowWrap: 'anywhere' }}>📍 {venue.address}</div>
            <div style={{ color: '#71717a', fontSize: '0.8rem', marginTop: '0.25rem' }}>
              {venue.tournament_count > 0 ? `Đang dùng cho ${venue.tournament_count} giải` : 'Chưa có giải nào'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary kudo-tap" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }} disabled={pending}
              onClick={() => { setError(null); setDraft({ id: venue.id, name: venue.name, address: venue.address }); }}>
              Sửa
            </button>
            <button type="button" className="btn btn-danger kudo-tap" style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }} disabled={pending}
              onClick={() => handleDelete(venue)}>
              Xóa
            </button>
          </div>
        </div>
      ))}

      {draft ? (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.35)', background: 'rgba(14,165,233,0.06)' }}>
          <strong style={{ color: '#f8fafc' }}>{draft.id ? 'Sửa cơ sở' : 'Thêm cơ sở mới'}</strong>
          <div>
            <label htmlFor="venue_name" style={{ display: 'block', marginBottom: '0.4rem', color: '#aaa', fontWeight: 500 }}>Tên cơ sở</label>
            <input id="venue_name" className="input-field" required maxLength={120} value={draft.name} placeholder="VD: Cơ sở 2 – Cầu Giấy"
              onChange={e => setDraft({ ...draft, name: e.target.value })} style={{ width: '100%' }} />
          </div>
          <div>
            <label htmlFor="venue_address" style={{ display: 'block', marginBottom: '0.4rem', color: '#aaa', fontWeight: 500 }}>Địa chỉ</label>
            <input id="venue_address" className="input-field" required maxLength={300} value={draft.address} placeholder="VD: 123 Trần Duy Hưng, Cầu Giấy, Hà Nội"
              onChange={e => setDraft({ ...draft, address: e.target.value })} style={{ width: '100%' }} />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary kudo-tap" disabled={pending}>{pending ? 'Đang lưu...' : 'Lưu cơ sở'}</button>
            <button type="button" className="btn btn-secondary kudo-tap" disabled={pending} onClick={() => { setDraft(null); setError(null); }}>Hủy</button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-secondary kudo-tap" style={{ alignSelf: 'flex-start' }} onClick={() => { setError(null); setDraft({ ...EMPTY }); }}>
          + Thêm cơ sở
        </button>
      )}
    </div>
  );
}
