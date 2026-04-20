'use client';

import { useState } from 'react';
import { createTournament } from '../actions';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function CreateTournamentForm() {
  const [isPending, setIsPending] = useState(false);
  const router = useRouter();

  async function action(formData: FormData) {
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
      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="name" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>Tên giải đấu</label>
        <input 
          type="text" 
          id="name" 
          name="name" 
          className="input-field" 
          placeholder="Nhập tên giải..." 
          required 
          disabled={isPending}
        />
      </div>
      <div className="input-group" style={{ marginBottom: 0 }}>
        <label htmlFor="table_count" className="input-label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>Số lượng bàn thi đấu</label>
        <input 
          type="number" 
          id="table_count" 
          name="table_count" 
          className="input-field" 
          placeholder="Nhập số bàn (vd: 4, 8)..." 
          required 
          min="1"
          disabled={isPending}
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={isPending}>
        <Plus size={18} />
        {isPending ? 'Đang tạo...' : 'Tạo mới'}
      </button>
    </form>
  );
}
