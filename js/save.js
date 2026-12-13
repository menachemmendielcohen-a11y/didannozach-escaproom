// שמירה אוטומטית ב-localStorage, כולל הגנה מפני שמירה פגומה.
const KEY = 'didan-notzach-save', SET = 'didan-notzach-settings', V = 1;

export const freshState = () => ({
  v: V, room: 1, unlocked: 1, flags: {}, inv: [], docs: [], hints: {}, hintsUsed: 0,
  q: {}, partial: {}, seen: {}, time: 0, won: false
});
export const DEFAULT_SETTINGS = { music: 0.45, sfx: 0.7, muted: false, motion: true, labels: true, lock: true, sens: 1, quality: 'mid' };

const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const obj = v => v && typeof v === 'object' && !Array.isArray(v);
export function validSave(s) {
  return !!(obj(s) && s.v === V && Number.isInteger(s.room) && Number.isInteger(s.unlocked) && s.room >= 1 && s.unlocked <= 5 && s.room <= s.unlocked &&
    Array.isArray(s.inv) && Array.isArray(s.docs) && ['flags', 'hints', 'q', 'partial', 'seen'].every(k => obj(s[k])));
}
export const loadGame = () => { const s = read(KEY); return validSave(s) ? { ...freshState(), ...s } : null; };
export const saveGame = s => write(KEY, s);
export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...(read(SET) || {}) });
export const saveSettings = s => write(SET, s);
