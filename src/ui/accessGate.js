import { WECHAT_GATE_CONFIG } from '../config/gateConfig.js';
import { hashGateCode } from '../utils/hash.js';

const STORAGE_KEY = 'lumiere_dor_wechat_gate_unlock_v1';

/**
 * Checks whether the current browser has already unlocked VIP features via a valid WeChat gate code.
 */
export function isGateUnlocked() {
  if (!WECHAT_GATE_CONFIG.enabled) return true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.hash) return false;

    // Must still match one of the currently active valid hashes (lets owner invalidate old codes anytime!)
    if (!WECHAT_GATE_CONFIG.validCodeHashes.includes(data.hash)) {
      return false;
    }

    if (WECHAT_GATE_CONFIG.unlockDays > 0 && data.unlockedAt) {
      const expireMs = WECHAT_GATE_CONFIG.unlockDays * 24 * 60 * 60 * 1000;
      if (Date.now() - data.unlockedAt > expireMs) {
        localStorage.removeItem(STORAGE_KEY);
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies user-entered passcode against configured SHA-256 hashes (case-insensitive, trimmed).
 */
export function verifyAndStoreGateCode(rawInput) {
  if (!WECHAT_GATE_CONFIG.enabled) return true;
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return false;

  const computedHash = hashGateCode(trimmed, WECHAT_GATE_CONFIG.salt);
  const matched = WECHAT_GATE_CONFIG.validCodeHashes.includes(computedHash);
  if (!matched) return false;

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        hash: computedHash,
        unlockedAt: Date.now(),
      })
    );
  } catch {
    // Allow unlock for current session even if storage is disabled
  }
  return true;
}

export function clearGateUnlock() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
