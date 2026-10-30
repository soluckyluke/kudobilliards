'use client';

import { useState, useRef } from 'react';
import { createTournament, type VenueOptions } from '../actions';
import { ScheduleVenueFields, validateScheduleForm } from './ScheduleVenueFields';
import { CompetitionFields, validateCompetitionForm, type FieldError } from './CompetitionFields';
import { ImagePlus, Plus, Swords, ShieldAlert, Trophy, Ticket } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Format = 'single_elimination' | 'double_elimination' | 'double_to_single_top4' | 'double_to_single_top16';
type WildCardSlots = 0 | 1 | 2;

const isHybridFormat = (format: Format | null) =>
  format === 'double_to_single_top4' || format === 'double_to_single_top16';

export function CreateTournamentForm({ venueOptions }: { venueOptions: VenueOptions }) {
  const [isPending, setIsPending] = useState(false);
  const [format, setFormat] = useState<Format | null>(null);
  const [wildcardSlots, setWildcardSlots] = useState<WildCardSlots>(0);
  const [thumbnailName, setThumbnailName] = useState('');
  // Lỗi theo từng ô (name, table_count, format, thumbnail, starts_at, ends_at, max_players, game_type, rank, break_rule, race_to)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const tableCountRef = useRef<HTMLInputElement>(null);

  const clearError = (field: string) => setErrors(e => (e[field] ? { ...e, [field]: undefined } : e));

  // Dùng onSubmit + preventDefault (không dùng <form action>): React 19 tự xóa trắng form sau mỗi lần
  // chạy form action, kể cả khi báo lỗi → người dùng mất hết dữ liệu đã nhập.
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // --- Client-side validation ---
    const name = (formData.get('name') as string)?.trim();
    const tableCountStr = formData.get('table_count') as string;
    const tableCount = parseInt(tableCountStr);
    const thumbnail = formData.get('thumbnail');

    const fieldErrors: FieldError[] = [...validateScheduleForm(formData), ...validateCompetitionForm(formData)];
    const newErrors: typeof errors = Object.fromEntries(fieldErrors.map(e => [e.field, e.message]));

    if (!name) newErrors.name = 'Bạn cần nhập tên giải đấu';
    if (!tableCountStr || isNaN(tableCount) || tableCount < 1)
      newErrors.table_count = 'Bạn cần nhập số bàn dành cho giải đấu';
    if (!format) newErrors.format = 'Bạn cần chọn thể lệ thi đấu';
    if (thumbnail instanceof File && thumbnail.size > 0) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(thumbnail.type)) {
        newErrors.thumbnail = 'Ảnh chỉ hỗ trợ JPG, PNG, WebP hoặc GIF';
      } else if (thumbnail.size > 3 * 1024 * 1024) {
        newErrors.thumbnail = 'Ảnh không được vượt quá 3MB';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    formData.set('format', format!);
    formData.set('wildcard_slots', isHybridFormat(format) ? String(wildcardSlots) : '0');
    setIsPending(true);
    const result = await createTournament(formData);
    setIsPending(false);

    if (result.success) {
      router.push(`/tournament/${result.id}`);
    } else if (result.error) {
      alert(result.error);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate suppressHydrationWarning style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Tournament Name */}
      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="name" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Tên giải đấu
        </label>
        <input
          ref={nameRef}
          type="text"
          id="name"
          name="name"
          className="input-field"
          placeholder="Nhập tên giải..."
          disabled={isPending}
          onChange={() => clearError('name')}
          style={errors.name ? { borderColor: '#ef4444' } : {}}
        />
        {errors.name && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.name}
          </p>
        )}
      </div>

      {/* Table Count */}
      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="table_count" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Số lượng bàn thi đấu
        </label>
        <input
          ref={tableCountRef}
          type="number"
          id="table_count"
          name="table_count"
          className="input-field"
          placeholder="Nhập số bàn (vd: 4, 8)..."
          min="1"
          disabled={isPending}
          onChange={() => clearError('table_count')}
          style={errors.table_count ? { borderColor: '#ef4444' } : {}}
        />
        {errors.table_count && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.table_count}
          </p>
        )}
      </div>

      {/* Lịch + địa điểm */}
      <ScheduleVenueFields
        options={venueOptions}
        disabled={isPending}
        errors={errors}
        onChange={clearError}
      />

      {/* Số cơ thủ tối đa + nội dung thi đấu */}
      <CompetitionFields
        disabled={isPending}
        errors={errors}
        onChange={clearError}
      />

      {/* Tournament Thumbnail */}
      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="thumbnail" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Ảnh đại diện giải đấu <span style={{ color: '#71717a', fontWeight: 400 }}>(không bắt buộc)</span>
        </label>
        <label
          htmlFor="thumbnail"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            minHeight: '54px',
            padding: '0.75rem 0.9rem',
            borderRadius: '8px',
            border: errors.thumbnail ? '1px solid #ef4444' : '1px dashed rgba(148,163,184,0.38)',
            background: 'rgba(15,23,42,0.36)',
            color: '#cbd5e1',
            cursor: isPending ? 'not-allowed' : 'pointer',
          }}
        >
          <span style={{
            width: '34px',
            height: '34px',
            borderRadius: '8px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(14,165,233,0.14)',
            color: '#38bdf8',
            flexShrink: 0,
          }}>
            <ImagePlus size={18} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', minWidth: 0 }}>
            <strong style={{ fontSize: '0.86rem', color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {thumbnailName || 'Chọn ảnh thumbnail / ảnh đại diện'}
            </strong>
            <span style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
              JPG, PNG, WebP hoặc GIF · tối đa 3MB. Nếu bỏ trống, hệ thống dùng ảnh mặc định.
            </span>
          </span>
        </label>
        <input
          type="file"
          id="thumbnail"
          name="thumbnail"
          accept="image/jpeg,image/png,image/webp,image/gif"
          disabled={isPending}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            setThumbnailName(file?.name || '');
            if (errors.thumbnail) setErrors(errorState => ({ ...errorState, thumbnail: undefined }));
          }}
          style={{ display: 'none' }}
        />
        {errors.thumbnail && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.thumbnail}
          </p>
        )}
      </div>

      {/* Format Selector — no default, must be chosen */}
      <div style={{ marginBottom: 0 }}>
        <label className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Thể lệ thi đấu
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => {
              setFormat('single_elimination');
              setWildcardSlots(0);
              setErrors(e => ({ ...e, format: undefined }));
            }}
            disabled={isPending}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.75rem 0.5rem',
              borderRadius: '8px',
              border: format === 'single_elimination'
                ? '2px solid #60a5fa'
                : errors.format
                  ? '2px solid rgba(239,68,68,0.6)'
                  : '2px solid rgba(255,255,255,0.1)',
              background: format === 'single_elimination'
                ? 'rgba(96,165,250,0.12)'
                : 'rgba(255,255,255,0.04)',
              color: format === 'single_elimination' ? '#60a5fa' : '#aaa',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              fontSize: '0.78rem',
              fontWeight: 600,
              lineHeight: 1.3,
              textAlign: 'center',
            }}
          >
            <Swords size={18} />
            <span>Loại trực tiếp</span>
            <span style={{ fontSize: '0.68rem', fontWeight: 400, color: format === 'single_elimination' ? '#93c5fd' : '#666' }}>
              1 mạng
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormat('double_to_single_top4');
              setErrors(e => ({ ...e, format: undefined }));
            }}
            disabled={isPending}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.75rem 0.5rem',
              borderRadius: '8px',
              border: format === 'double_to_single_top4'
                ? '2px solid #4ade80'
                : errors.format
                  ? '2px solid rgba(239,68,68,0.6)'
                  : '2px solid rgba(255,255,255,0.1)',
              background: format === 'double_to_single_top4'
                ? 'rgba(74,222,128,0.10)'
                : 'rgba(255,255,255,0.04)',
              color: format === 'double_to_single_top4' ? '#4ade80' : '#aaa',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              fontSize: '0.78rem',
              fontWeight: 600,
              lineHeight: 1.3,
              textAlign: 'center',
            }}
          >
            <ShieldAlert size={18} />
            <span>Loại trực tiếp kép</span>
            <span style={{ fontSize: '0.68rem', fontWeight: 400, color: format === 'double_to_single_top4' ? '#86efac' : '#666' }}>
              Không giới hạn cơ thủ
            </span>
            <span style={{ fontSize: '0.66rem', fontWeight: 400, color: format === 'double_to_single_top4' ? '#bbf7d0' : '#555' }}>
              Top 8: 1 mạng
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormat('double_to_single_top16');
              setErrors(e => ({ ...e, format: undefined }));
            }}
            disabled={isPending}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.75rem 0.5rem',
              borderRadius: '8px',
              border: format === 'double_to_single_top16'
                ? '2px solid #fbbf24'
                : errors.format
                  ? '2px solid rgba(239,68,68,0.6)'
                  : '2px solid rgba(255,255,255,0.1)',
              background: format === 'double_to_single_top16'
                ? 'rgba(251,191,36,0.12)'
                : 'rgba(255,255,255,0.04)',
              color: format === 'double_to_single_top16' ? '#fbbf24' : '#aaa',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              fontSize: '0.78rem',
              fontWeight: 600,
              lineHeight: 1.3,
              textAlign: 'center',
            }}
          >
            <Trophy size={18} />
            <span>2 mạng đến Top 16</span>
            <span style={{ fontSize: '0.68rem', fontWeight: 400, color: format === 'double_to_single_top16' ? '#fde68a' : '#666' }}>
              Top 16: 1 mạng
            </span>
          </button>
        </div>
        {errors.format && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.format}
          </p>
        )}
      </div>

      {isHybridFormat(format) && (
        <div style={{
          background: 'rgba(251,191,36,0.06)',
          border: '1px solid rgba(251,191,36,0.2)',
          borderRadius: '8px',
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
        }}>
          <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', margin: 0, fontWeight: 600, color: '#f8fafc' }}>
            <Ticket size={16} color="#fbbf24" />
            Suất Wild Card dự phòng
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' }}>
            {[
              { value: 0 as const, title: 'Không mở', note: 'Giải chạy chuẩn' },
              { value: 1 as const, title: '1 suất', note: 'Tối đa 2 cơ thủ' },
              { value: 2 as const, title: '2 suất', note: 'Tối đa 4 cơ thủ' },
            ].map(option => {
              const selected = wildcardSlots === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setWildcardSlots(option.value)}
                  disabled={isPending}
                  style={{
                    border: selected ? '1px solid #fbbf24' : '1px solid rgba(255,255,255,0.12)',
                    background: selected ? 'rgba(251,191,36,0.16)' : 'rgba(255,255,255,0.04)',
                    color: selected ? '#fef3c7' : '#a1a1aa',
                    borderRadius: '8px',
                    padding: '0.65rem 0.45rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    minHeight: '66px',
                  }}
                >
                  <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.25rem' }}>{option.title}</span>
                  <span style={{ display: 'block', fontSize: '0.68rem', lineHeight: 1.3, color: selected ? '#fde68a' : '#71717a' }}>{option.note}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button type="submit" className="btn btn-primary" disabled={isPending}>
        <Plus size={18} />
        {isPending ? 'Đang tạo...' : 'Tạo mới'}
      </button>
    </form>
  );
}
