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

    const { champion, runnerUp, thirdPlace, isComplete } = results;
    const thirdNames = thirdPlace.map(p => p.name).join(' & ');

    const pendingText = 'Đang chờ chung kết...';

    // ── TV partial view ────────────────────────────────────────────────────────
    if (tvMode && !isComplete) {
        return (
            <>
                <style>{`
                    @keyframes pendingPulse {
                        0%,100% { opacity: 0.35; }
                        50%     { opacity: 0.75; }
                    }
                    @keyframes badgeGlow {
                        0%,100% { box-shadow: 0 0 10px rgba(205,127,50,0.4); }
                        50%     { box-shadow: 0 0 28px rgba(205,127,50,0.85); }
                    }
                `}</style>
                <div style={{
                    opacity: visible ? 1 : 0,
                    transform: visible ? 'translateY(0)' : 'translateY(-12px)',
                    transition: 'opacity 0.5s ease, transform 0.5s ease',
                    background: 'linear-gradient(135deg, #0d1218 0%, #1a1f2e 50%, #0d1218 100%)',
                    border: '1px solid rgba(205,127,50,0.4)',
                    borderRadius: '20px',
                    padding: '3rem 2.5rem',
                    marginBottom: '3rem',
                    textAlign: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #CD7F32 40%, #A0522D 60%, transparent)' }} />
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #CD7F32 40%, #A0522D 60%, transparent)' }} />

                    <div style={{ color: '#CD7F32', fontSize: '1.3rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '1.5rem' }}>
                        📋 KẾT QUẢ TẠM THỜI
                    </div>

                    <div style={{ marginBottom: '1.5rem' }}>
                        <div style={{ color: 'rgba(205,127,50,0.75)', fontSize: '1.1rem', fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                            🥉 ĐỒNG HẠNG 3
                        </div>
                        <div style={{ color: '#D4955A', fontSize: '3.5rem', fontWeight: 900, lineHeight: 1.2, animation: 'badgeGlow 3s ease-in-out infinite' }}>
                            {thirdNames || '—'}
                        </div>
                    </div>

                    <div style={{ color: '#FFD700', fontSize: '1.6rem', fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', animation: 'pendingPulse 2s ease-in-out infinite', marginTop: '1rem' }}>
                        ⚔️ CHUNG KẾT SẮP DIỄN RA
                    </div>
                </div>
            </>
        );
    }

    // ── Normal + TV complete/partial ──────────────────────────────────────────
    return (
        <>
            <style>{`
                @keyframes championShimmer {
                    0%,100% { text-shadow: 0 0 10px #FFD700, 0 0 25px #FFD700; }
                    50%     { text-shadow: 0 0 20px #FFD700, 0 0 50px #FFA500, 0 0 80px #FF8C00; }
                }
                @keyframes pendingBlink {
                    0%,100% { opacity: 0.28; }
                    50%     { opacity: 0.65; }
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
                background: isComplete
                    ? 'linear-gradient(135deg, #0d1b2a 0%, #1a2744 50%, #0d1b2a 100%)'
                    : 'linear-gradient(135deg, #0a1018 0%, #121820 50%, #0a1018 100%)',
                border: isComplete
                    ? '1px solid rgba(255,215,0,0.4)'
                    : '1px solid rgba(205,127,50,0.3)',
                borderRadius: tvMode ? '20px' : '14px',
                padding: tvMode ? '4rem 3rem' : '2rem 1.5rem',
                marginBottom: tvMode ? '3rem' : '2rem',
                textAlign: 'center',
                position: 'relative',
                overflow: 'hidden',
            }}>
                {/* top / bottom accent bars */}
                <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0, height: '3px',
                    background: isComplete
                        ? 'linear-gradient(90deg, transparent, #FFD700 40%, #FFA500 60%, transparent)'
                        : 'linear-gradient(90deg, transparent, #CD7F32 40%, #A0522D 60%, transparent)',
                }} />
                <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px',
                    background: isComplete
                        ? 'linear-gradient(90deg, transparent, #FFD700 40%, #FFA500 60%, transparent)'
                        : 'linear-gradient(90deg, transparent, #CD7F32 40%, #A0522D 60%, transparent)',
                }} />

                {/* Floating star decorations (TV complete only) */}
                {tvMode && isComplete && (['★','✦','✧','★','✦'] as const).map((star, i) => (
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
                <div style={{
                    color: isComplete ? '#FFD700' : '#CD7F32',
                    fontSize: tvMode ? '1.6rem' : '0.95rem',
                    fontWeight: 700,
                    marginBottom: tvMode ? '2.5rem' : '1.25rem',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                }}>
                    {isComplete ? '🏆 KẾT QUẢ CHÍNH THỨC' : '📋 KẾT QUẢ TẠM THỜI'}
                </div>

                {/* Champion */}
                <div style={{ marginBottom: tvMode ? '3rem' : '1.75rem' }}>
                    <div style={{
                        color: isComplete ? 'rgba(255,215,0,0.75)' : 'rgba(255,255,255,0.25)',
                        fontSize: tvMode ? '1.2rem' : '0.72rem',
                        fontWeight: 600,
                        letterSpacing: '0.2em',
                        textTransform: 'uppercase',
                        marginBottom: '0.5rem',
                    }}>
                        🏆 Vô Địch
                    </div>
                    {isComplete ? (
                        <div style={{
                            color: '#FFD700',
                            fontSize: tvMode ? '4.5rem' : '2.4rem',
                            fontWeight: 900,
                            lineHeight: 1.15,
                            animation: 'championShimmer 2.8s ease-in-out infinite',
                        }}>
                            {champion?.name ?? '—'}
                        </div>
                    ) : (
                        <div style={{
                            color: 'rgba(255,255,255,0.22)',
                            fontSize: tvMode ? '2rem' : '1.1rem',
                            fontWeight: 600,
                            fontStyle: 'italic',
                            animation: 'pendingBlink 2s ease-in-out infinite',
                        }}>
                            {pendingText}
                        </div>
                    )}
                </div>

                {/* Runner-up + Third */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: tvMode ? '5rem' : '3rem', flexWrap: 'wrap' }}>
                    <div>
                        <div style={{
                            color: isComplete ? 'rgba(192,192,192,0.8)' : 'rgba(255,255,255,0.22)',
                            fontSize: tvMode ? '1rem' : '0.68rem',
                            fontWeight: 600,
                            letterSpacing: '0.15em',
                            textTransform: 'uppercase',
                            marginBottom: '0.4rem',
                        }}>
                            🥈 Á Quân
                        </div>
                        {isComplete ? (
                            <div style={{ color: '#E0E0E0', fontSize: tvMode ? '2.2rem' : '1.2rem', fontWeight: 700 }}>
                                {runnerUp?.name ?? '—'}
                            </div>
                        ) : (
                            <div style={{
                                color: 'rgba(255,255,255,0.2)',
                                fontSize: tvMode ? '1.4rem' : '0.9rem',
                                fontWeight: 600,
                                fontStyle: 'italic',
                                animation: 'pendingBlink 2s ease-in-out infinite',
                                animationDelay: '0.3s',
                            }}>
                                {pendingText}
                            </div>
                        )}
                    </div>

                    {thirdNames && (
                        <div>
                            <div style={{ color: 'rgba(205,127,50,0.85)', fontSize: tvMode ? '1rem' : '0.68rem', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                                🥉 Đồng Hạng 3
                            </div>
                            <div style={{ color: '#D4955A', fontSize: tvMode ? '2.2rem' : '1.2rem', fontWeight: 700, lineHeight: 1.4 }}>
                                {thirdNames}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
