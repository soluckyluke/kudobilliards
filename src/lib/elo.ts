export function calculateEloUpdate(winnerRating: number, loserRating: number) {
    // K-factor determines how volatile the ratings are.
    const K = 32;
    
    const expectedWinner = 1 / (1 + Math.pow(10, (loserRating - winnerRating) / 400));
    const expectedLoser = 1 / (1 + Math.pow(10, (winnerRating - loserRating) / 400));
    
    // Add logic to prevent rating from dropping below 0
    const winnerGain = Math.max(1, Math.round(K * (1 - expectedWinner)));
    
    // loserLoss will be negative (e.g. -16)
    const loserLoss = Math.round(K * (0 - expectedLoser));
    
    return { winnerGain, loserLoss };
}

export function getRankBadge(elo: number) {
    if (elo >= 1500) return { name: '🐉 Rồng Xanh', color: '#eab308', bg: '#422006' };
    if (elo >= 1300) return { name: '💎 Kim Cương', color: '#38bdf8', bg: '#082f49' };
    if (elo >= 1150) return { name: '🥇 Bạch Kim', color: '#a78bfa', bg: '#2e1065' };
    if (elo >= 1050) return { name: '🥈 Vàng', color: '#fbbf24', bg: '#451a03' };
    if (elo >= 950) return { name: '🥉 Bạc', color: '#94a3b8', bg: '#0f172a' };
    return { name: '🪵 Tân Binh', color: '#a1a1aa', bg: '#18181b' };
}
