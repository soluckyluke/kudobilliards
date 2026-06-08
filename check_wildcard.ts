import Database from 'better-sqlite3';

const db = new Database('./data/billiards.db', { readonly: true });
const tournamentId = 'e6e1c392-f37b-49a9-adc9-f6a1be70597a';

const matches = db.prepare('SELECT * FROM matches WHERE tournament_id = ?').all(tournamentId) as any[];

const errors: string[] = [];

// Index matches by ID for quick lookup
const matchMap = new Map();
matches.forEach(m => matchMap.set(m.id, m));

const wildcards = matches.filter(m => m.bracket_type === 'wildcard');

wildcards.forEach(wc => {
    if (!wc.next_match_id) {
        errors.push(`LỖI NGIÊM TRỌNG: Trận Wild Card ${wc.id} không có next_match_id! Cơ thủ thắng sẽ không thể vào nhánh thua.`);
    } else {
        const nextMatch = matchMap.get(wc.next_match_id);
        if (!nextMatch) {
            errors.push(`LỖI: Trận Wild Card ${wc.id} trỏ next_match_id tới ${wc.next_match_id} không tồn tại!`);
        } else if (nextMatch.bracket_type !== 'losers') {
            errors.push(`LỖI: Trận Wild Card ${wc.id} trỏ tới trận ${nextMatch.id} không thuộc nhánh thua (nó thuộc ${nextMatch.bracket_type})!`);
        } else {
            // Count BYE slots available in the target match when the wildcard was injected
            // (Assuming it was injected correctly, let's just count total wildcard pointers vs open slots)
            const wildcardsPointingHere = wildcards.filter(w => w.next_match_id === nextMatch.id);
            // It's hard to accurately calculate original nullCount if resolveByes altered it, 
            // but we can just report what we see.
            
            // Checking if multiple wildcards point to the same match and exceed 2
            if (wildcardsPointingHere.length > 2) {
                errors.push(`LỖI XUNG ĐỘT: Trận Losers ${nextMatch.id} đang nhận tới ${wildcardsPointingHere.length} người từ Wild Card (Vượt quá 2 khe của 1 trận)!`);
            }
        }
    }
});

console.log(JSON.stringify({ 
    totalWildcards: wildcards.length, 
    errors 
}, null, 2));
