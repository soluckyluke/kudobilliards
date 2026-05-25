'use client';

import { useState, useRef } from 'react';
import { createTournament } from '../actions';
import { Plus, Swords, ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Format = 'single_elimination' | 'double_elimination';

export function CreateTournamentForm() {
  const [isPending, setIsPending] = useState(false);
  const [format, setFormat] = useState<Format | null>(null);
  const [errors, setErrors] = useState<{ name?: string; table_count?: string; format?: string }>({});
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const tableCountRef = useRef<HTMLInputElement>(null);

  async function action(formData: FormData) {
    // --- Client-side validation ---
    const name = (formData.get('name') as string)?.trim();
    const tableCountStr = formData.get('table_count') as string;
    const tableCount = parseInt(tableCountStr);

    const newErrors: typeof errors = {};

    if (!name) newErrors.name = 'Bạn cần nhập tên giải đấu';
    if (!tableCountStr || isNaN(tableCount) || tableCount < 1)
      newErrors.table_count = 'Bạn cần nhập số bàn dành cho giải đấu';
    if (!format) newErrors.format = 'Bạn cần chọn thể lệ thi đấu';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    formData.set('format', format!);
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
    <form action={action} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
          onChange={() => errors.name && setErrors(e => ({ ...e, name: undefined }))}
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
          onChange={() => errors.table_count && setErrors(e => ({ ...e, table_count: undefined }))}
          style={errors.table_count ? { borderColor: '#ef4444' } : {}}
        />
        {errors.table_count && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.table_count}
          </p>
        )}
      </div>

      {/* Format Selector — no default, must be chosen */}
      <div style={{ marginBottom: 0 }}>
        <label className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
          Thể lệ thi đấu
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => {
              setFormat('single_elimination');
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
              setFormat('double_elimination');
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
              border: format === 'double_elimination'
                ? '2px solid #4ade80'
                : errors.format
                  ? '2px solid rgba(239,68,68,0.6)'
                  : '2px solid rgba(255,255,255,0.1)',
              background: format === 'double_elimination'
                ? 'rgba(74,222,128,0.10)'
                : 'rgba(255,255,255,0.04)',
              color: format === 'double_elimination' ? '#4ade80' : '#aaa',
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
            <span style={{ fontSize: '0.68rem', fontWeight: 400, color: format === 'double_elimination' ? '#86efac' : '#666' }}>
              2 mạng
            </span>
          </button>
        </div>
        {errors.format && (
          <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            ⚠ {errors.format}
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary" disabled={isPending}>
        <Plus size={18} />
        {isPending ? 'Đang tạo...' : 'Tạo mới'}
      </button>
    </form>
  );
}
