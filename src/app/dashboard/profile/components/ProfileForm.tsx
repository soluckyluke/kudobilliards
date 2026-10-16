'use client';

import { useState } from 'react';
import { updateClubProfile, ClubProfile } from '@/app/actions';

export function ProfileForm({ initialData }: { initialData: ClubProfile | null }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    const result = await updateClubProfile(formData);

    if (result.error) {
       setError(result.error);
    } else {
       setSuccess(true);
    }
    setLoading(false);
  }

  // Handle auto-generating slug
  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
     if (!initialData?.club_slug) {
         const name = e.target.value;
         const slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
         const slugInput = document.getElementById('club_slug') as HTMLInputElement;
         if (slugInput) slugInput.value = slug;
     }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {error && <div className="alert alert-error" style={{ marginBottom: '1rem', padding: '1rem', backgroundColor: 'rgba(244, 67, 54, 0.1)', color: '#f44336', borderRadius: '4px', border: '1px solid #f44336' }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: '1rem', padding: '1rem', backgroundColor: 'rgba(76, 175, 80, 0.1)', color: '#4caf50', borderRadius: '4px', border: '1px solid #4caf50' }}>Cập nhật thông tin thành công!</div>}

      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#aaa' }}>Tên Quán (Câu Lạc Bộ)</label>
        <input 
          type="text" 
          name="club_name" 
          required 
          defaultValue={initialData?.club_name || ''}
          onChange={handleNameChange}
          placeholder="VD: Kudo Billiards Club" 
          className="input-field" 
          style={{ width: '100%', fontSize: '1rem', padding: '0.8rem' }}
        />
      </div>

      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#aaa' }}>Đường dẫn trang web (Slug)</label>
        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#1a1a1a', borderRadius: '6px', border: '1px solid #333', overflow: 'hidden' }}>
            <span style={{ padding: '0.8rem', color: '#888', backgroundColor: '#222', borderRight: '1px solid #333' }}>domain.com/c/</span>
            <input 
              type="text" 
              name="club_slug" 
              id="club_slug"
              required 
              defaultValue={initialData?.club_slug || ''}
              placeholder="kudo-billiards" 
              className="input-field" 
              style={{ flex: 1, border: 'none', borderRadius: 0, outline: 'none' }}
            />
        </div>
        <small style={{ display: 'block', marginTop: '0.5rem', color: '#666' }}>Chữ thường không dấu, viết liền bằng gạch ngang. Khách hàng sẽ truy cập link này để xem tất cả giải đấu của bạn.</small>
      </div>

      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#aaa' }}>Địa chỉ cơ sở chính</label>
        <input 
          type="text" 
          name="club_address"
          defaultValue={initialData?.club_address || ''}
          placeholder="VD: 123 Đường XYZ, TP. HCM" 
          className="input-field" 
          style={{ width: '100%', fontSize: '1rem', padding: '0.8rem' }}
        />
      </div>

      <button type="submit" className="btn btn-primary" disabled={loading} style={{ alignSelf: 'flex-start', padding: '0.8rem 2rem', fontSize: '1.05rem', marginTop: '1rem' }}>
        {loading ? 'Đang lưu...' : 'Lưu Hồ Sơ'}
      </button>
    </form>
  )
}
