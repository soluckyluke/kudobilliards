'use client';

import { Player, addPlayer, bulkAddPlayers, removePlayer, generateBracket, updatePlayerSeed } from '@/app/actions';
import { useState, useRef } from 'react';
import { UserPlus, Trash2, GitMerge, FileText } from 'lucide-react';

export function PlayerManager({ tournamentId, initialPlayers }: { tournamentId: string, initialPlayers: Player[] }) {
  const [isPending, setIsPending] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  async function handleAddPlayer(formData: FormData) {
    setIsPending(true);
    await addPlayer(tournamentId, formData);
    formRef.current?.reset();
    setIsPending(false);
  }

  async function handleRemove(playerId: string) {
    setIsPending(true);
    await removePlayer(tournamentId, playerId);
    setIsPending(false);
  }

  async function handleBulkSubmit() {
     if (!bulkText.trim()) return;
     setIsPending(true);
     const res = await bulkAddPlayers(tournamentId, bulkText) as any;
     setIsPending(false);
     
     if (res.error) {
        alert(res.error);
     } else {
        let msg = `Đã thêm ${res.added} cơ thủ thành công!`;
        if (res.duplicates > 0) {
           msg += `\n(Bỏ qua ${res.duplicates} cơ thủ bị trùng lặp)`;
        }
        alert(msg);
        setBulkText('');
        setShowBulkModal(false);
     }
  }

  async function handleGenerate() {
    setIsGenerating(true);
    const res = await generateBracket(tournamentId);
    if (res.error) {
      alert(res.error);
      setIsGenerating(false);
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: '2rem', alignItems: 'start' }}>
      <div className="glass-panel">
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600 }}>Thêm cơ thủ</h2>
        <form action={handleAddPlayer} ref={formRef} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="playerName" className="input-label">Tên cơ thủ</label>
            <input 
              type="text" 
              id="playerName" 
              name="name" 
              className="input-field" 
              placeholder="Nhập tên cơ thủ..." 
              required 
              disabled={isPending || isGenerating}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isPending || isGenerating}>
            <UserPlus size={18} />
            Thêm cơ thủ
          </button>
          
          <button 
             type="button" 
             className="btn btn-secondary" 
             style={{ marginTop: '0.5rem', width: '100%', borderColor: 'var(--glass-border)', display: 'flex', justifyContent: 'center' }}
             onClick={() => setShowBulkModal(true)}
             disabled={isPending || isGenerating}
          >
             <FileText size={18} />
             Thêm nhanh (dán danh sách)
          </button>
        </form>
      </div>

      <div className="glass-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
            Người tham gia ({initialPlayers.length})
          </h2>
          <button 
            onClick={handleGenerate}
            disabled={initialPlayers.length < 2 || isGenerating || isPending}
            className="btn btn-primary"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none' }}
          >
            <GitMerge size={18} />
            {isGenerating ? 'Đang tạo...' : 'Tạo sơ đồ nhánh'}
          </button>
        </div>

        {initialPlayers.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem 0' }}>
            Chưa có cơ thủ nào. Thêm ít nhất 2 người để tạo nhánh đấu.
          </p>
        ) : (
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '65vh', overflowY: 'auto', paddingRight: '0.5rem' }}>
            {initialPlayers.map(p => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', border: '1px solid var(--glass-border)', gap: '0.5rem' }}>
                <span style={{ fontWeight: 500, fontSize: '0.85rem', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="number"
                    min="1"
                    placeholder="Hạt giống"
                    defaultValue={p.seed || ''}
                    onBlur={async (e) => {
                      const val = e.target.value ? parseInt(e.target.value) : null;
                      if (val !== p.seed) {
                        setIsPending(true);
                        await updatePlayerSeed(tournamentId, p.id, val);
                        setIsPending(false);
                      }
                    }}
                    disabled={isPending || isGenerating}
                    style={{ width: '80px', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #444', background: '#1c1c1c', color: '#fff', fontSize: '0.8rem' }}
                    title="Nhập số để gán vị trí hạt giống cố định"
                  />
                  <button 
                    onClick={() => handleRemove(p.id)}
                    disabled={isPending || isGenerating}
                    className="btn btn-danger"
                    style={{ padding: '0.3rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Xóa cơ thủ"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bulk Add Modal */}
      {showBulkModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100
        }}>
           <div className="glass-panel" style={{ width: '90%', maxWidth: '500px', background: '#2e2e2e' }}>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: '#fff', fontWeight: 600 }}>Thêm nhanh danh sách</h3>
              <p style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: '1rem' }}>Mỗi dòng chứa một tên cơ thủ. Hệ thống sẽ tự động lọc người bị trùng tên.</p>
              
              <textarea 
                 value={bulkText}
                 onChange={e => setBulkText(e.target.value)}
                 className="input-field"
                 style={{ minHeight: '200px', marginBottom: '1.5rem', resize: 'vertical', background: '#1c1c1c' }}
                 placeholder="Ví dụ:&#10;Cơ thủ 1&#10;Cơ thủ 2&#10;Cơ thủ 3"
                 disabled={isPending}
              />
              
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                 <button className="btn btn-secondary" onClick={() => setShowBulkModal(false)} disabled={isPending}>Hủy</button>
                 <button className="btn btn-primary" onClick={handleBulkSubmit} disabled={isPending || !bulkText.trim()}>
                    {isPending ? 'Đang xử lý...' : 'Xác nhận Thêm'}
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
