'use client';

import type { TournamentResults } from '@/app/actions';
import { useEffect, useState } from 'react';

export function PodiumBanner({ results, tvMode = false }: {
    results: TournamentResults;
    tvMode?: boolean;
}) {
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const t = setTimeout(() => setVisible(true), 80);
        return () => clearTimeout(t);
    }, []);

    const third = [results.thirdPlace[0]?.name, results.thirdPlace[1]?.name].filter(Boolean).join(' & ');

    return (
        <>
            <style>{`
                @keyframes championShimmer {
                    0%,100% { text-shadow: 0 0 10px #FFD700, 0 0 25px #FFD700; }
                    50%     { text-shadow: 0 0 20px #FFD700, 0 0 50px #FFA500, 0 0 80px #FF8C00; }
                }
                @keyframes starFloat {
                    0%,100% { transform: translateY(0) rotate(0deg); opacity: 0.55; }
                    33%     { transform: translateY(-14px) rotate(120deg); opacity: 1; }
                    66%     { transform: translateY(5px) rotate(240deg); opacity: 0.75; }
                }
            `}</style>

            <div style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'scale(1)' : 'scale(0.93)',
                transition: 'opacity 0.55s ease, transform 0.55s ease',
                background: 'linear-gradient(135deg, #0d1b2a 0%, #1a2744 50%, #0d1b2a 100%)',
                border: '1px solid rgba(255,215,0,0.4)',
                borderRadius: tvMode ? '20px' : '14px',
                padding: tvMode ? '4rem 3rem' : '2rem 1.5rem',
                marginBottom: tvMode ? '3rem' : '2rem',
                textAlign: 'center',
                position: 'relative',
                overflow: 'hidden',
            }}>
                {/* top / bottom gold bars */}
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #FFD700 40%, #FFA500 60%, transparent)' }} />
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #FFD700 40%, #FFA500 60%, transparent)' }} />

                {/* Floating star decorations (TV only) */}
                {tvMode && (['★','✦','✧','★','✦'] as const).map((star, i) => (
                    <span key={i} aria-hidden style={{
                        position: 'absolute',
                        top: `${8 + i * 17}%`,
                        ...(i % 2 === 0 ? { left: `${2 + i * 2}%` } : { right: `${2 + i * 2}%` }),
                        color: '#FFD700',
                        fontSize: `${1.1 + (i % 3) * 0.55}rem`,
                        animation: `starFloat ${2 + i * 0.45}s ease-in-out infinite`,
                        animationDelay: `${i * 0.3}s`,
                        pointerEvents: 'none',
                    }}>{star}</span>
                ))}

                {/* Section title */}
                <div style={{ color: '#FFD700', fontSize: tvMode ? '1.6rem' : '0.95rem', fontWeight: 700, marginBottom: tvMode ? '2.5rem' : '1.25rem', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                    🏆 Kết Quả Giải Đấu
                </div>

                {/* Champion */}
                <div style={{ marginBottom: tvMode ? '3rem' : '1.75rem' }}>
                    <div style={{ color: 'rgba(255,215,0,0.75)', fontSize: tvMode ? '1.2rem' : '0.72rem', fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                        🥇 Vô Địch
                    </div>
                    <div style={{
                        color: '#FFD700',
                        fontSize: tvMode ? '4.5rem' : '2.4rem',
                        fontWeight: 900,
                        lineHeight: 1.15,
                        animation: 'championShimmer 2.8s ease-in-out infinite',
                    }}>
                        {results.champion?.name ?? '—'}
                    </div>
                </div>

                {/* Runner-up + Third */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: tvMode ? '5rem' : '3rem', flexWrap: 'wrap' }}>
                    <div>
                        <div style={{ color: 'rgba(192,192,192,0.8)', fontSize: tvMode ? '1rem' : '0.68rem', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>🥈 Á Quân</div>
                        <div style={{ color: '#E0E0E0', fontSize: tvMode ? '2.2rem' : '1.2rem', fontWeight: 700 }}>
                            {results.runnerUp?.name ?? '—'}
                        </div>
                    </div>
                    {third && (
                        <div>
                            <div style={{ color: 'rgba(205,127,50,0.85)', fontSize: tvMode ? '1rem' : '0.68rem', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>🥉 Đồng Hạng 3</div>
                            <div style={{ color: '#D4955A', fontSize: tvMode ? '2.2rem' : '1.2rem', fontWeight: 700, lineHeight: 1.4 }}>
                                {third}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
