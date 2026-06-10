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

    const nameFontSize   = tvMode ? '32px' : '20px';
    const thirdFontSize  = tvMode ? '22px' : '15px';
    const pendingStyle: React.CSSProperties = {
        fontSize: nameFontSize,
        fontWeight: 400,
        color: 'rgba(255,255,255,0.2)',
        fontStyle: 'italic',
        animation: 'podiumBlink 2s ease-in-out infinite',
    };

    // Show TBD second slot only while tournament is ongoing and 1 bronze confirmed
    const showSecondThirdSlot = thirdPlace.length === 1 && !isComplete;

    return (
        <>
            <style>{`
                @keyframes podiumBlink {
                    0%,100% { opacity: 0.25; }
                    50%     { opacity: 0.6; }
                }
            `}</style>

            <div style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(-8px)',
                transition: 'opacity 0.5s ease, transform 0.5s ease',
                maxWidth: '560px',
                marginLeft: 'auto',
                marginRight: 'auto',
                marginBottom: tvMode ? '3rem' : '2rem',
            }}>
                {/* ── Title ──────────────────────────────────────────────────── */}
                <div style={{
                    textAlign: 'center',
                    fontSize: tvMode ? '14px' : '12px',
                    letterSpacing: '3px',
                    color: '#C9A84C',
                    fontWeight: 500,
                    marginBottom: '1.5rem',
                    textTransform: 'uppercase',
                }}>
                    {isComplete ? 'KẾT QUẢ CHÍNH THỨC' : 'KẾT QUẢ TẠM THỜI'}
                </div>

                {/* ── Champion card ──────────────────────────────────────────── */}
                <div style={{
                    padding: '1.25rem 1rem',
                    borderRadius: '12px',
                    textAlign: 'center',
                    background: 'rgba(201,168,76,0.08)',
                    border: '0.5px solid rgba(201,168,76,0.35)',
                    marginBottom: '14px',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #C9A84C, transparent)' }} />
                    <div style={{ fontSize: '11px', letterSpacing: '3px', color: '#C9A84C', fontWeight: 500, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                        Vô Địch
                    </div>
                    {isComplete
                        ? <div style={{ fontSize: nameFontSize, fontWeight: 500, color: '#E8D5A3' }}>{champion?.name ?? '—'}</div>
                        : <div style={pendingStyle}>Đang chờ chung kết...</div>
                    }
                </div>

                {/* ── Runner-up card ─────────────────────────────────────────── */}
                <div style={{
                    padding: '1.25rem 1rem',
                    borderRadius: '12px',
                    textAlign: 'center',
                    background: 'rgba(192,192,192,0.07)',
                    border: '0.5px solid rgba(192,192,192,0.2)',
                    marginBottom: '14px',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, transparent, #A8A8A8, transparent)' }} />
                    <div style={{ fontSize: '11px', letterSpacing: '3px', color: '#A8A8A8', fontWeight: 500, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                        Á Quân
                    </div>
                    {isComplete
                        ? <div style={{ fontSize: nameFontSize, fontWeight: 500, color: '#D0D0D0' }}>{runnerUp?.name ?? '—'}</div>
                        : <div style={{ ...pendingStyle, animationDelay: '0.3s' }}>Đang chờ chung kết...</div>
                    }
                </div>

                {/* ── Third place section (chỉ hiện khi có dữ liệu) ─────────── */}
                {thirdPlace.length > 0 && (
                    <>
                        {/* Divider */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '4px 0 14px' }}>
                            <div style={{ flex: 1, height: '0.5px', background: 'rgba(176,141,87,0.3)' }} />
                            <span style={{ fontSize: '11px', letterSpacing: '1px', color: 'rgba(176,141,87,0.55)', whiteSpace: 'nowrap' }}>
                                Đồng hạng 3
                            </span>
                            <div style={{ flex: 1, height: '0.5px', background: 'rgba(176,141,87,0.3)' }} />
                        </div>

                        {/* Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                            {thirdPlace.map(p => (
                                <div key={p.id} style={{
                                    padding: '1rem 0.75rem',
                                    borderRadius: '8px',
                                    textAlign: 'center',
                                    background: 'rgba(176,141,87,0.06)',
                                    border: '0.5px solid rgba(176,141,87,0.15)',
                                    position: 'relative',
                                    overflow: 'hidden',
                                }}>
                                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'linear-gradient(90deg, transparent, rgba(176,141,87,0.5), transparent)' }} />
                                    <div style={{ fontSize: '11px', letterSpacing: '1px', color: '#B08D57', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                                        Hạng 3
                                    </div>
                                    <div style={{ fontSize: thirdFontSize, fontWeight: 500, color: '#C9A87A' }}>
                                        {p.name}
                                    </div>
                                </div>
                            ))}

                            {/* TBD slot khi mới xác định được 1 trong 2 đồng hạng 3 */}
                            {showSecondThirdSlot && (
                                <div style={{
                                    padding: '1rem 0.75rem',
                                    borderRadius: '8px',
                                    textAlign: 'center',
                                    background: 'rgba(176,141,87,0.03)',
                                    border: '0.5px solid rgba(176,141,87,0.08)',
                                }}>
                                    <div style={{ fontSize: '11px', letterSpacing: '1px', color: 'rgba(176,141,87,0.35)', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                                        Hạng 3
                                    </div>
                                    <div style={{ ...pendingStyle, fontSize: thirdFontSize, animationDelay: '0.6s' }}>
                                        Đang chờ...
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}
