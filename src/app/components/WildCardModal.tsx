'use client';

import { useState } from 'react';
import { addWildCardPlayers } from '@/app/actions';
import { X, AlertTriangle, Swords, ChevronRight, Info } from 'lucide-react';

type WildCardResult = {
  error?: string;
  wcMatchCount?: number;
  entryLbRound?: number;
};

interface WildCardModalProps {
  tournamentId: string;
  availableLBSlots: number;
  format: 'single_elimination' | 'double_elimination' | 'double_to_single_top4' | 'double_to_single_top16';
  onClose: () => void;
}

export function WildCardModal({ tournamentId, availableLBSlots, format, onClose }: WildCardModalProps) {
  const [playersText, setPlayersText] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ wcMatchCount: number; entryLbRound: number } | null>(null);

  const hybridKnockoutSize = format === 'double_to_single_top4' ? 8 : format === 'double_to_single_top16' ? 16 : null;
  const isHybrid = hybridKnockoutSize !== null;
  const hybridLabel = hybridKnockoutSize ? `Top ${hybridKnockoutSize}` : 'vòng sau';
  const playerNames = playersText.split('\n').map(n => n.trim()).filter(n => n.length > 0);
  const wcMatchCount = Math.floor(playerNames.length / 2);
  const hasOdd = playerNames.length % 2 !== 0;
  const slotsNeeded = wcMatchCount + (hasOdd ? 1 : 0);
  const canSubmit = playerNames.length >= 2 && slotsNeeded <= availableLBSlots && (!isHybrid || !hasOdd);

  async function handleSubmit() {
    if (!canSubmit) return;
    setIsPending(true);
    setError(null);
    const res = await addWildCardPlayers(tournamentId, playerNames) as WildCardResult;
    setIsPending(false);
    if (res?.error) {
      setError(res.error);
    } else {
      setSuccess({ wcMatchCount: res.wcMatchCount ?? 0, entryLbRound: res.entryLbRound ?? 0 });
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 200,
        padding: '1rem',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: 'linear-gradient(135deg, #1e1e2e 0%, #252535 100%)',
        border: '1px solid #3a3a5a',
        borderRadius: '12px',
        width: '100%',
        maxWidth: '480px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(90deg, rgba(234,179,8,0.2) 0%, rgba(239,68,68,0.15) 100%)',
          borderBottom: '1px solid rgba(234,179,8,0.3)',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Swords size={20} color="#eab308" />
            <h2 style={{ margin: 0, color: '#fff', fontSize: '1.1rem', fontWeight: 700 }}>
              Thêm Cơ Thủ Wild Card
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Success State */}
          {success ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ fontSize: '2.5rem' }}>⚔️</div>
              <h3 style={{ color: '#4ade80', fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
                Đã tạo {success.wcMatchCount} trận Wild Card!
              </h3>
              <p style={{ color: '#aaa', fontSize: '0.9rem', margin: 0 }}>
                {isHybrid ? (
                  <>Người chiến thắng sẽ vào <strong style={{ color: '#fff' }}>Play-in tranh vé {hybridLabel}</strong> để tiếp tục thi đấu.</>
                ) : (
                  <>Người chiến thắng sẽ vào <strong style={{ color: '#fff' }}>Nhánh Thua — LB Round {success.entryLbRound}</strong> để tiếp tục thi đấu.</>
                )}
              </p>
              <div style={{
                background: 'rgba(234,179,8,0.1)',
                border: '1px solid rgba(234,179,8,0.3)',
                borderRadius: '8px',
                padding: '0.75rem',
                color: '#fbbf24',
                fontSize: '0.85rem',
              }}>
                💡 Tìm các trận Wild Card ở phần Nhánh Wild Card phía dưới màn hình.
              </div>
              <button
                onClick={onClose}
                style={{
                  background: '#4ade80',
                  color: '#000',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.75rem 2rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                  marginTop: '0.5rem',
                }}
              >
                Xong — Đóng
              </button>
            </div>
          ) : (
            <>
              {/* Info Banner */}
              <div style={{
                background: 'rgba(234,179,8,0.08)',
                border: '1px solid rgba(234,179,8,0.25)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                display: 'flex',
                gap: '0.6rem',
                alignItems: 'flex-start',
              }}>
                <Info size={15} color="#eab308" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ color: '#d4b96a', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  {isHybrid ? (
                    <>
                      Cơ thủ Wild Card chỉ có <strong>1 mạng</strong>. Mỗi 2 cơ thủ tạo 1 suất; người thắng sẽ đánh <strong>Play-in tranh vé {hybridLabel}</strong>.
                      Hiện còn <strong style={{ color: '#fbbf24' }}>{availableLBSlots} suất Wild Card</strong>.
                    </>
                  ) : (
                    <>
                      Cơ thủ Wild Card chỉ có <strong>1 mạng</strong> — thi đấu loại trực tiếp. Người thắng sẽ vào <strong>Nhánh Thua</strong> ở round sớm nhất còn trống.
                      Hiện có <strong style={{ color: '#fbbf24' }}>{availableLBSlots} slot trống</strong> trong Nhánh Thua.
                    </>
                  )}
                </div>
              </div>

              {/* Textarea */}
              <div>
                <label style={{ display: 'block', color: '#ccc', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  Danh sách cơ thủ (mỗi dòng 1 tên)
                </label>
                <textarea
                  id="wc-player-names"
                  value={playersText}
                  onChange={(e) => { setPlayersText(e.target.value); setError(null); }}
                  rows={6}
                  placeholder={'Nguyễn Văn A\nTrần Văn B\nLê Văn C\nPhạm Văn D'}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    background: '#111',
                    border: '1px solid #3a3a5a',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '0.9rem',
                    resize: 'vertical',
                    outline: 'none',
                    lineHeight: 1.6,
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Preview */}
              {playerNames.length > 0 && (
                <div style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid #333',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}>
                  <div style={{ color: '#aaa', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                    XEM TRƯỚC
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                    <div style={{ color: '#fff', fontSize: '0.88rem' }}>
                      <span style={{ color: '#aaa' }}>Số cơ thủ: </span>
                      <strong style={{ color: '#60a5fa' }}>{playerNames.length}</strong>
                    </div>
                    <div style={{ color: '#fff', fontSize: '0.88rem' }}>
                      <span style={{ color: '#aaa' }}>Số trận WC: </span>
                      <strong style={{ color: '#60a5fa' }}>{wcMatchCount}</strong>
                    </div>
                    <div style={{ color: '#fff', fontSize: '0.88rem' }}>
                      <span style={{ color: '#aaa' }}>{isHybrid ? 'Suất cần dùng: ' : 'Slot cần dùng: '}</span>
                      <strong style={{ color: slotsNeeded > availableLBSlots ? '#ef4444' : '#4ade80' }}>{slotsNeeded}/{availableLBSlots}</strong>
                    </div>
                  </div>
                  {hasOdd && !isHybrid && (
                    <div style={{ color: '#fbbf24', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      ⚡ Số lẻ — 1 người sẽ được BYE (auto thắng vào Nhánh Thua luôn)
                    </div>
                  )}
                  {hasOdd && isHybrid && (
                    <div style={{ color: '#f87171', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <AlertTriangle size={12} /> Chế độ {hybridLabel} cần số cơ thủ Wild Card chẵn.
                    </div>
                  )}
                  {slotsNeeded > availableLBSlots && (
                    <div style={{ color: '#f87171', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <AlertTriangle size={12} /> Không đủ {isHybrid ? 'suất Wild Card' : 'slot'} — giảm số cơ thủ{isHybrid ? '.' : ' hoặc chờ thêm trận LB hoàn thành.'}
                    </div>
                  )}
                </div>
              )}

              {/* Error */}
              {error && (
                <div style={{
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.4)',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#fca5a5',
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  {error}
                </div>
              )}

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                <button
                  onClick={onClose}
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    color: '#ccc',
                    border: '1px solid #3a3a5a',
                    borderRadius: '8px',
                    padding: '0.65rem 1.25rem',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  Hủy
                </button>
                <button
                  id="wc-submit-btn"
                  onClick={handleSubmit}
                  disabled={!canSubmit || isPending}
                  style={{
                    background: canSubmit && !isPending
                      ? 'linear-gradient(135deg, #eab308 0%, #f97316 100%)'
                      : 'rgba(255,255,255,0.08)',
                    color: canSubmit && !isPending ? '#000' : '#555',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.65rem 1.5rem',
                    cursor: canSubmit && !isPending ? 'pointer' : 'not-allowed',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.2s',
                  }}
                >
                  {isPending ? 'Đang tạo...' : (
                    <>
                      <Swords size={15} />
                      Tạo Nhánh Wild Card
                      <ChevronRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
