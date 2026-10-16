'use client';

import Link from 'next/link';
import type { VenueOptions } from '@/app/actions';

/** Kiểm tra ở trình duyệt (server kiểm tra lại y hệt). Ô datetime-local cùng định dạng nên so chuỗi là đúng thứ tự. */
export function validateScheduleForm(formData: FormData): string | null {
  const startsAt = String(formData.get('starts_at') || '');
  const endsAt = String(formData.get('ends_at') || '');
  if (!startsAt || !endsAt) return 'Bạn cần nhập thời gian bắt đầu và thời gian kết thúc (dự kiến)';
  if (endsAt <= startsAt) return 'Thời gian kết thúc phải sau thời gian bắt đầu';
  return null;
}

export function ScheduleVenueFields({
  options,
  defaults,
  disabled,
  error,
  onChange,
}: {
  options: VenueOptions;
  defaults?: { starts_at?: string; ends_at?: string; venue_id?: string | null };
  disabled?: boolean;
  error?: string | null;
  onChange?: () => void;
}) {
  const noAddress = !options.mainAddress && options.venues.length === 0;
  const errorBorder = error ? { borderColor: '#ef4444' } : {};
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '0.75rem' }}>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="starts_at" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
            Thời gian bắt đầu
          </label>
          <input type="datetime-local" id="starts_at" name="starts_at" className="input-field" required disabled={disabled}
            defaultValue={defaults?.starts_at || ''} onChange={onChange} style={{ width: '100%', minWidth: 0, ...errorBorder }} />
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="ends_at" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
            Thời gian kết thúc (dự kiến)
          </label>
          <input type="datetime-local" id="ends_at" name="ends_at" className="input-field" required disabled={disabled}
            defaultValue={defaults?.ends_at || ''} onChange={onChange} style={{ width: '100%', minWidth: 0, ...errorBorder }} />
        </div>
      </div>
      <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: '-0.5rem 0 0' }}>
        Giờ Việt Nam. Kết thúc ước lượng gần đúng là được.
      </p>
      {error && (
        <p style={{ color: '#ef4444', fontSize: '0.8rem', margin: '-0.5rem 0 0' }}>⚠ {error}</p>
      )}

      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="venue_id" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Tổ chức tại
        </label>
        <select id="venue_id" name="venue_id" className="input-field" disabled={disabled} defaultValue={defaults?.venue_id || 'main'} style={{ width: '100%' }}>
          <option value="main">
            {options.mainAddress ? `Cơ sở chính – ${options.mainAddress}` : 'Cơ sở chính (chưa có địa chỉ)'}
          </option>
          {options.venues.map(v => (
            <option key={v.id} value={v.id}>{`${v.name} – ${v.address}`}</option>
          ))}
        </select>
      </div>

      {noAddress && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', padding: '0.75rem 0.9rem', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.35)', background: 'rgba(251,191,36,0.08)', color: '#fde68a', fontSize: '0.85rem' }}>
          <span>📍 Bổ sung địa chỉ quán để khách tìm đến.</span>
          <Link href="/dashboard/profile" className="btn btn-secondary kudo-tap" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
            Cập nhật hồ sơ quán
          </Link>
        </div>
      )}
    </div>
  );
}
