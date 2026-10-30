'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { VenueOptions } from '../../actions';
import { CreateTournamentForm } from '../../components/CreateTournamentForm';

type CreateTournamentSectionProps = {
  venueOptions: VenueOptions;
};

export function CreateTournamentSection({ venueOptions }: CreateTournamentSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <section style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Plus size={18} aria-hidden="true" />
            Tạo giải đấu
          </button>
        </div>
      </section>
    );
  }

  return (
    <section style={{ marginBottom: '2rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          margin: '0 auto 1rem',
          maxWidth: '760px',
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Tạo giải đấu</h2>
          <p style={{ margin: '0.5rem 0 0', color: 'var(--text-muted)' }}>
            Khởi tạo thông tin cơ bản, thể lệ thi đấu và ảnh đại diện cho giải.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setIsOpen(false)}
          aria-controls="create-tournament-panel"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <X size={18} aria-hidden="true" />
          Đóng
        </button>
      </div>
      <div
        id="create-tournament-panel"
        className="glass-panel"
        style={{ maxWidth: '760px', margin: '0 auto' }}
      >
        <CreateTournamentForm venueOptions={venueOptions} />
      </div>
    </section>
  );
}
