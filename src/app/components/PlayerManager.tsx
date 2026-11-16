'use client';

import { Player, addPlayer, bulkAddPlayers, removePlayer, generateBracket, updatePlayerInfo, updatePlayerSeed } from '@/app/actions';
import { useState, useRef } from 'react';
import { UserPlus, Trash2, GitMerge, FileText, Edit2, Save, X } from 'lucide-react';

const PLAYER_RANKS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'];

export function PlayerManager({ tournamentId, initialPlayers, maxPlayers = null }: { tournamentId: string, initialPlayers: Player[], maxPlayers?: number | null }) {
  const [isPending, setIsPending] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRank, setEditRank] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  // Dùng onSubmit + preventDefault (không dùng <form action>): React 19 tự xóa trắng form sau mỗi lần
  // chạy action, kể cả khi server báo lỗi. Chỉ xóa form khi thêm thành công.
  async function handleAddPlayer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Đọc dữ liệu TRƯỚC khi khóa các ô (ô disabled không nằm trong FormData).
    const formData = new FormData(event.currentTarget);
    setIsPending(true);
    const res = await addPlayer(tournamentId, formData);
    if (res?.error) {
      alert(res.error);
    } else {
      formRef.current?.reset();
    }
    setIsPending(false);
  }

  async function handleRemove(playerId: string) {
    setIsPending(true);
    await removePlayer(tournamentId, playerId);
    setIsPending(false);
  }

  function startEditing(player: Player) {
    setEditingPlayerId(player.id);
    setEditName(player.name);
    setEditPhone(player.phone || '');
    setEditRank(player.rank || '');
  }

  function cancelEditing() {
    setEditingPlayerId(null);
    setEditName('');
    setEditPhone('');
    setEditRank('');
  }

  async function handleSaveInfo(playerId: string) {
    setIsPending(true);
    const res = await updatePlayerInfo(tournamentId, playerId, {
      name: editName,
      phone: editPhone,
      rank: editRank,
    });
    setIsPending(false);
    if (res?.error) {
      alert(res.error);
      return;
    }
    cancelEditing();
  }

  async function handleBulkSubmit() {
     if (!bulkText.trim()) return;
     setIsPending(true);
     const res = await bulkAddPlayers(tournamentId, bulkText);
     setIsPending(false);
     
     if (!('success' in res)) {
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

   async function handleSeedBlur(player: Player, input: HTMLInputElement) {
     const currentLockedSeed = player.seed_locked ? player.seed : null;
     const value = input.value ? parseInt(input.value) : null;

     if (value === currentLockedSeed) return;

     setIsPending(true);
     const res = await updatePlayerSeed(tournamentId, player.id, value);
     setIsPending(false);

     if (res?.error) {
       alert(res.error);
       input.value = currentLockedSeed ? String(currentLockedSeed) : '';
     }
   }

  return (
    <div className="kudo-two-col">
      <div className="glass-panel">
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 600 }}>Thêm cơ thủ</h2>
        <form onSubmit={handleAddPlayer} ref={formRef} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="playerPhone" className="input-label">Số điện thoại</label>
            <input
              type="tel"
              id="playerPhone"
              name="phone"
              className="input-field"
              placeholder="Có thể bỏ trống"
              disabled={isPending || isGenerating}
            />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="playerRank" className="input-label">Hạng cơ thủ</label>
            <select
              id="playerRank"
              name="rank"
              className="input-field"
              required
              defaultValue=""
              disabled={isPending || isGenerating}
            >
              <option value="" disabled>Chọn hạng...</option>
              {PLAYER_RANKS.map(rank => (
                <option key={rank} value={rank}>{rank}</option>
              ))}
            </select>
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
            Người tham gia ({maxPlayers ? `${initialPlayers.length}/${maxPlayers}` : initialPlayers.length})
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
          <ul className="kudo-player-list" style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '65vh', overflowY: 'auto', paddingRight: '0.5rem' }}>
            {initialPlayers.map(p => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', border: '1px solid var(--glass-border)', gap: '0.5rem' }}>
                {editingPlayerId === p.id ? (
                  <div className="kudo-player-edit" aria-label={`Sửa thông tin ${p.name}`}>
                    <div className="kudo-player-edit-fields">
                      <input className="input-field" value={editName} onChange={e => setEditName(e.target.value)} aria-label="Tên cơ thủ" placeholder="Tên cơ thủ" disabled={isPending || isGenerating} />
                      <input className="input-field" type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)} aria-label="Số điện thoại" placeholder="Số điện thoại" disabled={isPending || isGenerating} />
                      <select className="input-field" value={editRank} onChange={e => setEditRank(e.target.value)} aria-label="Hạng cơ thủ" disabled={isPending || isGenerating}>
                        <option value="" disabled>Hạng</option>
                        {PLAYER_RANKS.map(rank => <option key={rank} value={rank}>{rank}</option>)}
                      </select>
                    </div>
                    <div className="kudo-player-edit-actions">
                      <button type="button" className="btn btn-primary" onClick={() => handleSaveInfo(p.id)} disabled={isPending || isGenerating} title="Lưu thông tin cơ thủ" aria-label="Lưu thông tin cơ thủ"><Save size={14} /> Lưu</button>
                      <button type="button" className="btn btn-secondary" onClick={cancelEditing} disabled={isPending || isGenerating} title="Hủy sửa" aria-label="Hủy sửa"><X size={14} /> Hủy</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: '#9ca3af', fontSize: '0.72rem', marginTop: '0.12rem', flexWrap: 'wrap' }}>
                      <span>Hạng: <strong style={{ color: '#f8fafc' }}>{p.rank || 'N/A'}</strong></span>
                      {p.phone && <span>SĐT: {p.phone}</span>}
                    </div>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <div className="kudo-seed-editor">
                    <label htmlFor={`seed-${p.id}`}>Hạt giống</label>
                    <input
                      id={`seed-${p.id}`}
                      type="number"
                      min="1"
                      placeholder="Tự động"
                      defaultValue={p.seed_locked ? p.seed || '' : ''}
                      onBlur={(e) => handleSeedBlur(p, e.currentTarget)}
                      disabled={isPending || isGenerating}
                      className={p.seed_locked ? 'is-locked' : ''}
                      title="Nhập số để khóa hạt giống; để trống nếu muốn hệ thống tự xáo trộn."
                    />
                  </div>
                  <button
                    onClick={() => startEditing(p)}
                    disabled={isPending || isGenerating || editingPlayerId !== null}
                    className="btn btn-secondary"
                    style={{ padding: '0.3rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title={`Sửa thông tin ${p.name}`}
                    aria-label={`Sửa thông tin ${p.name}`}
                  >
                    <Edit2 size={14} />
                  </button>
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
        <div className="kudo-modal-overlay" style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '1rem'
        }}>
           <div className="glass-panel kudo-modal" style={{ width: '100%', maxWidth: '500px', background: '#2e2e2e' }}>
              <h3 className="kudo-modal-head" style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: '#fff', fontWeight: 600 }}>Thêm nhanh danh sách</h3>
              <div className="kudo-modal-body">
              <p style={{ color: '#aaa', fontSize: '0.85rem', marginBottom: '0.75rem', lineHeight: 1.5 }}>
                Mỗi dòng theo định dạng <strong style={{ color: '#fff' }}>Tên,Số điện thoại,Hạng</strong>. Số điện thoại có thể bỏ trống, hạng bắt buộc thuộc A, B, C, D, E, F, G, H, I, K.
              </p>
              <div style={{ background: '#1c1c1c', border: '1px solid #444', borderRadius: '6px', padding: '0.65rem', color: '#9ca3af', fontSize: '0.78rem', marginBottom: '0.85rem', lineHeight: 1.55 }}>
                Nguyễn Văn A,0901234567,H<br />
                Trần Văn B,0912345678,I<br />
                Lê Văn C,,H
              </div>
              
              <textarea 
                 value={bulkText}
                 onChange={e => setBulkText(e.target.value)}
                 className="input-field"
                 style={{ minHeight: '200px', marginBottom: '1.5rem', resize: 'vertical', background: '#1c1c1c' }}
                 placeholder={'Nguyễn Văn A,0901234567,H\nTrần Văn B,0912345678,I\nLê Văn C,,H'}
                 disabled={isPending}
              />
              </div>
              
              <div className="kudo-modal-foot" style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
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
