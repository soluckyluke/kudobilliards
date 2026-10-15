'use client';

import type { PublicPlayer, TournamentResults } from '@/app/actions';
import { Sparkles, Trophy } from 'lucide-react';
import Image from 'next/image';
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

    const displayName = (player: PublicPlayer | null | undefined, pendingText: string) => {
        if (player?.name) return player.name;
        return isComplete ? '-' : pendingText;
    };

    const displayPlayerRank = (player: PublicPlayer | null | undefined) => {
        if (!player?.rank) return null;
        return `Hạng ${player.rank}`;
    };

    const thirdSlots: Array<PublicPlayer | null> = [thirdPlace[0] ?? null, thirdPlace[1] ?? null];

    return (
        <>
            <style>{`
                @keyframes podiumReveal {
                    0% {
                        opacity: 0;
                        transform: translateY(14px) scale(0.985);
                    }
                    100% {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                @keyframes podiumShine {
                    0% { transform: translateX(-115%); opacity: 0; }
                    22% { opacity: 0.28; }
                    48% { opacity: 0.18; }
                    100% { transform: translateX(115%); opacity: 0; }
                }

                @keyframes podiumBlink {
                    0%, 100% { opacity: 0.38; }
                    50% { opacity: 0.72; }
                }

                .kudo-podium {
                    --podium-ink: #050b14;
                    --podium-panel: #081522;
                    --podium-panel-2: #0d2032;
                    --podium-base: #2f3742;
                    --podium-base-dark: #222a34;
                    --podium-text: #f7fafc;
                    --podium-muted: #aeb8c5;
                    --podium-gold: #f7c745;
                    --podium-gold-light: #fff0a8;
                    --podium-silver: #cbd5df;
                    --podium-silver-light: #f5f8fb;
                    --podium-bronze: #d8893a;
                    --podium-bronze-light: #ffc36a;
                    width: min(100%, 1120px);
                    margin: 0 auto 2rem;
                    opacity: 0;
                    transform: translateY(-8px);
                    transition: opacity 0.48s ease, transform 0.48s ease;
                    color: var(--podium-text);
                }

                .kudo-podium.is-visible {
                    opacity: 1;
                    transform: translateY(0);
                }

                .kudo-podium.is-tv {
                    width: min(100%, 1320px);
                    margin-bottom: 3rem;
                }

                .kudo-podium-title {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 10px;
                    margin-bottom: 18px;
                    color: #f1ca68;
                    font-size: 13px;
                    font-weight: 800;
                    letter-spacing: 3px;
                    text-align: center;
                    text-transform: uppercase;
                }

                .kudo-podium-title svg {
                    width: 17px;
                    height: 17px;
                    stroke-width: 2.3;
                }

                .kudo-podium-title .is-muted {
                    color: rgba(241, 202, 104, 0.58);
                }

                .kudo-podium.is-tv .kudo-podium-title {
                    font-size: 17px;
                    margin-bottom: 26px;
                }

                .kudo-podium.is-tv .kudo-podium-title svg {
                    width: 22px;
                    height: 22px;
                }

                .kudo-podium-stage {
                    position: relative;
                    overflow: hidden;
                    border: 1px solid rgba(234, 199, 112, 0.2);
                    border-radius: 12px;
                    background:
                        linear-gradient(120deg, rgba(255, 255, 255, 0.05) 0 1px, transparent 1px 92px),
                        linear-gradient(180deg, #0a1725 0%, var(--podium-ink) 100%);
                    box-shadow:
                        0 28px 70px rgba(0, 0, 0, 0.42),
                        inset 0 1px 0 rgba(255, 255, 255, 0.08);
                    padding: clamp(24px, 2.8vw, 34px) clamp(12px, 1.8vw, 24px) 0;
                }

                .kudo-podium-stage::before {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background:
                        linear-gradient(180deg, rgba(247, 199, 69, 0.13), transparent 28%),
                        linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.07) 48%, transparent 100%);
                    pointer-events: none;
                }

                .kudo-podium-stage::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(100deg, transparent 8%, rgba(255, 255, 255, 0.34) 48%, transparent 72%);
                    mix-blend-mode: screen;
                    pointer-events: none;
                    animation: podiumShine 6.5s ease-in-out infinite;
                }

                .kudo-podium-people,
                .kudo-podium-bars {
                    position: relative;
                    z-index: 1;
                    display: grid;
                    grid-template-columns: 1fr 1fr 1fr;
                    gap: 0;
                    align-items: end;
                }

                .kudo-podium-people {
                    min-height: 214px;
                }

                .kudo-podium.is-tv .kudo-podium-people {
                    min-height: 292px;
                }

                .kudo-podium-player {
                    min-width: 0;
                    padding: 0 clamp(8px, 1.4vw, 20px);
                    text-align: center;
                    animation: podiumReveal 0.62s ease both;
                }

                .kudo-podium-player.is-first {
                    align-self: start;
                    padding-top: 0;
                    animation-delay: 0.08s;
                }

                .kudo-podium-player.is-second {
                    padding-bottom: 16px;
                    animation-delay: 0.16s;
                }

                .kudo-podium-player.is-third-wrap {
                    animation-delay: 0.24s;
                }

                .kudo-podium-third-group {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: clamp(10px, 1.4vw, 22px);
                    align-items: end;
                    min-width: 0;
                    padding-bottom: 24px;
                }

                .kudo-podium-third-player {
                    min-width: 0;
                }

                .kudo-rank-badge {
                    position: relative;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 74px;
                    height: 64px;
                    margin: 0 auto 10px;
                    color: var(--podium-text);
                }

                .kudo-rank-badge img {
                    width: 100%;
                    height: auto;
                    object-fit: contain;
                    filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.36));
                }

                .kudo-rank-badge::before {
                    content: "";
                    position: absolute;
                    left: 50%;
                    bottom: 3px;
                    width: 52%;
                    height: 7px;
                    border-radius: 999px;
                    background: rgba(0, 0, 0, 0.26);
                    filter: blur(5px);
                    transform: translateX(-50%);
                }

                .kudo-rank-badge::after {
                    content: none;
                }

                .kudo-rank-badge.is-gold {
                    width: 88px;
                    height: 75px;
                    margin-bottom: 11px;
                }

                .kudo-rank-badge.is-silver {
                    width: 76px;
                    height: 65px;
                }

                .kudo-rank-badge.is-bronze {
                    width: 64px;
                    height: 54px;
                    margin-bottom: 9px;
                }

                .kudo-rank-label {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    min-height: 24px;
                    margin-bottom: 9px;
                    padding: 4px 10px;
                    border: 1px solid rgba(255, 255, 255, 0.12);
                    border-radius: 999px;
                    background: rgba(255, 255, 255, 0.055);
                    color: var(--podium-muted);
                    font-size: 10px;
                    font-weight: 800;
                    letter-spacing: 1.4px;
                    text-transform: uppercase;
                }

                .kudo-rank-label.is-gold {
                    border-color: rgba(247, 199, 69, 0.28);
                    background: rgba(247, 199, 69, 0.1);
                    color: #ffe08a;
                }

                .kudo-rank-label.is-bronze {
                    border-color: rgba(216, 137, 58, 0.22);
                    background: rgba(216, 137, 58, 0.08);
                    color: #ffc36a;
                }

                .kudo-podium-name {
                    width: 100%;
                    color: var(--podium-text);
                    font-size: clamp(17px, 2.05vw, 28px);
                    font-weight: 650;
                    line-height: 1.16;
                    letter-spacing: 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.34);
                }

                .kudo-podium-player.is-first .kudo-podium-name {
                    color: #fff4c7;
                    font-size: clamp(23px, 2.55vw, 34px);
                    font-weight: 800;
                }

                .kudo-podium-name.is-pending {
                    color: rgba(232, 237, 243, 0.38);
                    font-style: italic;
                    animation: podiumBlink 2s ease-in-out infinite;
                }

                .kudo-podium-name.is-third {
                    display: -webkit-box;
                    min-height: 2.32em;
                    font-size: clamp(13px, 1.02vw, 16px);
                    font-weight: 600;
                    white-space: normal;
                    -webkit-box-orient: vertical;
                    -webkit-line-clamp: 2;
                }

                .kudo-player-class {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    min-height: 24px;
                    margin-top: 8px;
                    padding: 0 11px;
                    border-radius: 999px;
                    background: rgba(14, 165, 233, 0.14);
                    border: 1px solid rgba(125, 211, 252, 0.28);
                    color: #bae6fd;
                    font-size: 12px;
                    font-weight: 800;
                    line-height: 1;
                }

                .kudo-podium.is-tv .kudo-player-class {
                    min-height: 30px;
                    padding: 0 15px;
                    font-size: 16px;
                }

                .kudo-podium.is-tv .kudo-podium-name {
                    font-size: clamp(28px, 3vw, 42px);
                }

                .kudo-podium.is-tv .kudo-podium-player.is-first .kudo-podium-name {
                    font-size: clamp(36px, 3.5vw, 54px);
                }

                .kudo-podium.is-tv .kudo-podium-name.is-third {
                    font-size: clamp(20px, 1.8vw, 30px);
                }

                .kudo-podium-bars {
                    height: 132px;
                    align-items: end;
                    background:
                        linear-gradient(180deg, transparent 0 20px, rgba(255, 255, 255, 0.04) 20px 21px, transparent 21px),
                        linear-gradient(180deg, transparent 0 28px, var(--podium-base-dark) 28px 100%);
                }

                .kudo-podium.is-tv .kudo-podium-bars {
                    height: 184px;
                }

                .kudo-podium-bar {
                    position: relative;
                    display: grid;
                    place-items: end center;
                    height: 88px;
                    overflow: hidden;
                    background:
                        linear-gradient(180deg, rgba(255, 255, 255, 0.08), transparent 38%),
                        linear-gradient(180deg, #424b56, var(--podium-base) 100%);
                    color: #f8fafc;
                    font-size: clamp(15px, 1.55vw, 20px);
                    font-weight: 800;
                    letter-spacing: 0;
                    padding-bottom: 21px;
                    box-shadow:
                        inset 0 1px 0 rgba(255, 255, 255, 0.18),
                        inset 0 -1px 0 rgba(0, 0, 0, 0.26);
                }

                .kudo-podium-bar::before {
                    content: "";
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: 0;
                    height: 36px;
                    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.38);
                }

                .kudo-podium-bar::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(115deg, rgba(255, 255, 255, 0.16), transparent 42%);
                    pointer-events: none;
                }

                .kudo-podium-bar.is-second {
                    border-top-left-radius: 12px;
                }

                .kudo-podium-bar.is-second::before {
                    background: linear-gradient(180deg, var(--podium-silver-light) 0%, var(--podium-silver) 100%);
                }

                .kudo-podium-bar.is-first {
                    height: 132px;
                    z-index: 2;
                    background:
                        linear-gradient(180deg, rgba(255, 244, 199, 0.2), transparent 40%),
                        linear-gradient(180deg, #45413a, #2d3035 100%);
                    padding-bottom: 25px;
                    color: #fff4c7;
                }

                .kudo-podium-bar.is-first::before {
                    height: 76px;
                    background: linear-gradient(180deg, var(--podium-gold-light) 0%, var(--podium-gold) 54%, #c88716 100%);
                }

                .kudo-podium-bar.is-third {
                    border-top-right-radius: 12px;
                }

                .kudo-podium-bar.is-third::before {
                    background: linear-gradient(180deg, var(--podium-bronze-light) 0%, var(--podium-bronze) 100%);
                }

                .kudo-podium-bar span {
                    position: relative;
                    z-index: 1;
                    display: inline-flex;
                    align-items: center;
                    max-width: calc(100% - 20px);
                    text-align: center;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                .kudo-podium.is-tv .kudo-podium-bar {
                    height: 120px;
                    font-size: 26px;
                    padding-bottom: 30px;
                }

                .kudo-podium.is-tv .kudo-podium-bar.is-first {
                    height: 184px;
                    padding-bottom: 40px;
                }

                .kudo-podium.is-tv .kudo-podium-bar.is-first::before {
                    height: 112px;
                }

                @media (max-width: 820px) {
                    .kudo-podium {
                        width: 100%;
                    }

                    .kudo-podium-stage {
                        padding: 20px 12px 0;
                        border-radius: 10px;
                    }

                    .kudo-podium-title {
                        gap: 8px;
                        font-size: 11px;
                        letter-spacing: 2px;
                    }

                    .kudo-podium-people {
                        grid-template-columns: 1fr;
                        min-height: 0;
                        gap: 22px;
                    }

                    .kudo-podium-player {
                        padding: 0 8px;
                    }

                    .kudo-podium-player.is-first {
                        order: 1;
                    }

                    .kudo-podium-player.is-second {
                        order: 2;
                        padding-bottom: 0;
                    }

                    .kudo-podium-player.is-third-wrap {
                        order: 3;
                    }

                    .kudo-podium-third-group {
                        padding-bottom: 0;
                    }

                    .kudo-rank-badge {
                        width: 68px;
                        height: 58px;
                    }

                    .kudo-rank-badge.is-gold {
                        width: 78px;
                        height: 66px;
                    }

                    .kudo-rank-badge.is-bronze {
                        width: 58px;
                        height: 49px;
                    }

                    .kudo-podium-name,
                    .kudo-podium-player.is-first .kudo-podium-name {
                        font-size: clamp(19px, 5.6vw, 26px);
                    }

                    .kudo-podium-name.is-third {
                        font-size: clamp(14px, 4.2vw, 18px);
                    }

                    .kudo-player-class {
                        min-height: 22px;
                        margin-top: 6px;
                        padding: 0 9px;
                        font-size: 11px;
                    }

                    .kudo-podium-bars {
                        margin-top: 22px;
                        height: 100px;
                    }

                    .kudo-podium-bar {
                        height: 68px;
                        font-size: 13px;
                        padding-bottom: 16px;
                    }

                    .kudo-podium-bar.is-first {
                        height: 100px;
                        padding-bottom: 18px;
                    }

                    .kudo-podium-bar.is-first::before {
                        height: 58px;
                    }

                    .kudo-podium-bar span {
                        max-width: calc(100% - 12px);
                    }
                }

                @media (max-width: 460px) {
                    .kudo-podium-third-group {
                        grid-template-columns: 1fr;
                        gap: 18px;
                    }

                    .kudo-podium-bar {
                        font-size: 12px;
                    }
                }
            `}</style>

            <section className={`kudo-podium ${tvMode ? 'is-tv' : ''} ${visible ? 'is-visible' : ''}`}>
                <div className="kudo-podium-title">
                    <Sparkles aria-hidden="true" className="is-muted" />
                    <span>{isComplete ? 'KẾT QUẢ CHÍNH THỨC' : 'KẾT QUẢ TẠM THỜI'}</span>
                    <Trophy aria-hidden="true" />
                </div>

                <div className="kudo-podium-stage">
                    <div className="kudo-podium-people">
                        <div className="kudo-podium-player is-second">
                            <div className="kudo-rank-badge is-silver" aria-hidden="true">
                                <Image
                                    src="/podium-icons/rank-2-laurel.png"
                                    alt=""
                                    width={94}
                                    height={80}
                                    sizes="76px"
                                    loading="eager"
                                />
                            </div>
                            <div className="kudo-rank-label">Á quân</div>
                            <div className={`kudo-podium-name ${runnerUp ? '' : 'is-pending'}`}>
                                {displayName(runnerUp, 'Đang chờ chung kết...')}
                            </div>
                            {displayPlayerRank(runnerUp) && <div className="kudo-player-class">{displayPlayerRank(runnerUp)}</div>}
                        </div>

                        <div className="kudo-podium-player is-first">
                            <div className="kudo-rank-badge is-gold" aria-hidden="true">
                                <Image
                                    src="/podium-icons/rank-1-laurel.png"
                                    alt=""
                                    width={94}
                                    height={80}
                                    sizes="88px"
                                    priority
                                />
                            </div>
                            <div className="kudo-rank-label is-gold">Vô địch</div>
                            <div className={`kudo-podium-name ${champion ? '' : 'is-pending'}`}>
                                {displayName(champion, 'Đang chờ chung kết...')}
                            </div>
                            {displayPlayerRank(champion) && <div className="kudo-player-class">{displayPlayerRank(champion)}</div>}
                        </div>

                        <div className="kudo-podium-player is-third-wrap">
                            <div className="kudo-podium-third-group">
                                {thirdSlots.map((player, index) => (
                                    <div key={player?.id ?? `third-pending-${index}`} className="kudo-podium-third-player">
                                        <div className="kudo-rank-badge is-bronze" aria-hidden="true">
                                            <Image
                                                src="/podium-icons/rank-3-laurel.png"
                                                alt=""
                                                width={94}
                                                height={80}
                                                sizes="64px"
                                                loading="eager"
                                            />
                                        </div>
                                        <div className="kudo-rank-label is-bronze">Hạng ba</div>
                                        <div className={`kudo-podium-name is-third ${player ? '' : 'is-pending'}`}>
                                            {displayName(player, 'Đang chờ...')}
                                        </div>
                                        {displayPlayerRank(player) && <div className="kudo-player-class">{displayPlayerRank(player)}</div>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="kudo-podium-bars" aria-hidden="true">
                        <div className="kudo-podium-bar is-second"><span>Hạng 2</span></div>
                        <div className="kudo-podium-bar is-first"><span>Hạng 1</span></div>
                        <div className="kudo-podium-bar is-third"><span>Đồng hạng 3</span></div>
                    </div>
                </div>
            </section>
        </>
    );
}
