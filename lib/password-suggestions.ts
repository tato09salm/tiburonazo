const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

function randomIndex(max: number): number {
  const array = new Uint32Array(1);
  globalThis.crypto.getRandomValues(array);
  return array[0] % max;
}

function generateSinglePassword(length = 12): string {
  const chars: string[] = [
    UPPER[randomIndex(UPPER.length)],
    UPPER[randomIndex(UPPER.length)],
    LOWER[randomIndex(LOWER.length)],
    LOWER[randomIndex(LOWER.length)],
    DIGITS[randomIndex(DIGITS.length)],
    DIGITS[randomIndex(DIGITS.length)],
    SYMBOLS[randomIndex(SYMBOLS.length)],
  ];

  while (chars.length < length) {
    chars.push(ALL[randomIndex(ALL.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

export function generateRecommendedPasswords(count = 3): string[] {
  const results: string[] = [];
  for (let i = 0; i < count; i++) {
    results.push(generateSinglePassword(12 + (i % 2) * 2));
  }
  return results;
}

export interface PasswordStrength {
  score: number; // 0-4
  label: string;
  color: string;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  let score = 0;
  if (checks.minLength) score++;
  if (checks.hasUpper && checks.hasLower) score++;
  if (checks.hasDigit) score++;
  if (checks.hasSymbol && password.length >= 10) score++;

  const map: Record<number, { label: string; color: string }> = {
    0: { label: "Muy débil", color: "bg-red-500" },
    1: { label: "Débil", color: "bg-orange-500" },
    2: { label: "Aceptable", color: "bg-amber-500" },
    3: { label: "Buena", color: "bg-sky-500" },
    4: { label: "Muy segura", color: "bg-emerald-500" },
  };

  return {
    score,
    label: map[score].label,
    color: map[score].color,
    checks,
  };
}
