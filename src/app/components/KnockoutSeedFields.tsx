'use client';

import { useEffect, useState, useTransition } from 'react';
import { Save } from 'lucide-react';
import { applyKnockoutDraw, getKnockoutDraw, type KnockoutDrawContext } from '@/app/actions-knockout';
import { validateKnockoutSeeds, type KnockoutSeed } from '@/lib/knockout-draw';

export function KnockoutSeedFields({ tournamentId }: { tournamentId: string }) {
  const [context, setContext] = useState<KnockoutDrawContext | null>(null);
  const [seeds, setSeeds] = useState<KnockoutSeed[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const seedError = context ? validateKnockoutSeeds(context.slots, seeds) : null;

  useEffect(() => {
    let active = true;
    getKnockoutDraw(tournamentId).then(result => {
      if (!active) return;
      if (result.context) { setContext(result.context); setSeeds(result.context.seeds); }
      else setError(result.error ?? 'Không thể tải hạt giống chặng 2.');
    }).catch(() => { if (active) setError('Không thể tải hạt giống chặng 2.'); });
    return () => { active = false; };
  }, [tournamentId]);

  function save() {
    if (!context || pending || seedError) return;
    startTransition(async () => {
      setError(null);
      setSaved(false);
      try {
        const result = await applyKnockoutDraw(tournamentId, { revision: context.revision, mode: 'manual', slots: context.slots, seeds, allowSeededPair: true });
        if (!result.success) { setError(result.error ?? 'Không thể lưu hạt giống.'); return; }
        const latest = await getKnockoutDraw(tournamentId);
        if (latest.context) { setContext(latest.context); setSeeds(latest.context.seeds); setSaved(true); }
        else setError(latest.error ?? 'Vui lòng tải lại danh sách.');
      } catch {
        setError('Không thể xác nhận cập nhật. Vui lòng mở lại danh sách để kiểm tra.');
      }
    });
  }

  return (
    <details className="kudo-knockout-seeds">
      <summary>Hạt giống chặng 2{context ? ` (${seeds.length}/${context.size / 2})` : ''}</summary>
      {context && <>
        <div className="kudo-knockout-seed-grid">
          {context.players.map(player => (
            <label key={player.id}>
              <span>{player.name}</span>
              <select aria-label={`Hạt giống chặng 2 của ${player.name}`} value={seeds.find(seed => seed.playerId === player.id)?.seed ?? 0} disabled={pending} onChange={event => {
                const seed = Number(event.target.value);
                setSeeds(previous => [...previous.filter(item => item.playerId !== player.id), ...(seed ? [{ playerId: player.id, seed }] : [])]);
                setSaved(false);
              }}>
                <option value={0}>Không</option>
                {Array.from({ length: context.size / 2 }, (_, index) => <option key={index} value={index + 1}>#{index + 1}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button type="button" onClick={save} disabled={pending || !!seedError} className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '.85rem', padding: '6px 10px', marginTop: 10 }}><Save size={15} />{pending ? 'Đang lưu...' : 'Lưu hạt giống'}</button>
      </>}
      {(error || seedError) && <p role="alert" style={{ color: '#fca5a5', fontSize: '.85rem' }}>{error ?? seedError}</p>}
      {saved && <p role="status" style={{ color: '#86efac', fontSize: '.85rem' }}>Đã lưu hạt giống; sơ đồ hiện tại không thay đổi.</p>}
    </details>
  );
}
