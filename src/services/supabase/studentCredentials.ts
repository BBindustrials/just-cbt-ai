// src/services/supabase/studentCredentials.ts
//
// ============================================================================
// SINGLE SOURCE OF TRUTH FOR STUDENT LOGIN EMAIL + PASSWORD
// ============================================================================
// Every place that creates or updates a student MUST call these helpers.
// Never inline `Math.random()` or the domain string anywhere else.
// ============================================================================

/**
 * The domain used for every generated student email.
 * Change it here ONCE and every code path updates.
 */
export const STUDENT_EMAIL_DOMAIN = 'justcbtai.com';

/** Optional institution-specific subdomain prefix (e.g. "ais" → ais.justcbtai.com).
 *  Set to null to skip the prefix and use the bare domain. */
export const USE_INSTITUTION_SUBDOMAIN = false;

/**
 * Normalizes a name fragment for the email local-part:
 *  - trims
 *  - lowercases
 *  - strips anything that isn't a-z or 0-9
 */
function normalizeNamePart(s: string): string {
  return (s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Generates the 4-digit random suffix used in student emails.
 * Always call this ONCE per student and reuse the same value.
 */
export function makeEmailSuffix(): number {
  return Math.floor(1000 + Math.random() * 9000);
}

/**
 * Builds a student email from the given parts.
 *
 * @param firstName        student's first name
 * @param lastName         student's last name
 * @param suffix           the 4-digit suffix (from makeEmailSuffix()); pass
 *                         the SAME value you'll use for the DB write
 * @param institutionAbbr  optional — used only when USE_INSTITUTION_SUBDOMAIN
 *                         is true. Falls back to no prefix.
 *
 * Examples (with defaults):
 *   buildStudentEmail('Tope', 'David', 6633) === 'tope.david.6633@justcbtai.com'
 */
export function buildStudentEmail(
  firstName: string,
  lastName: string,
  suffix: number,
  institutionAbbr?: string
): string {
  const f = normalizeNamePart(firstName);
  const l = normalizeNamePart(lastName);
  const prefix =
    USE_INSTITUTION_SUBDOMAIN && institutionAbbr
      ? `${normalizeNamePart(institutionAbbr)}.`
      : '';
  return `${f}.${l}.${suffix}@${prefix}${STUDENT_EMAIL_DOMAIN}`;
}

/**
 * Convenience wrapper: generates the suffix AND the email in one shot.
 * Returns both so the caller can persist either or both.
 *
 *   const { email, suffix } = makeStudentEmail('Tope', 'David', 'AIS');
 */
export function makeStudentEmail(
  firstName: string,
  lastName: string,
  institutionAbbr?: string
): { email: string; suffix: number } {
  const suffix = makeEmailSuffix();
  return {
    email: buildStudentEmail(firstName, lastName, suffix, institutionAbbr),
    suffix,
  };
}

// ============================================================================
// PASSWORDS
// ============================================================================
const ADJECTIVES = [
  'Brave','Happy','Strong','Swift','Bold','Clever','Wise','Calm','Bright','Charming',
  'Daring','Eager','Fierce','Gentle','Helpful','Jolly','Kind','Loyal','Merry','Noble',
  'Patient','Quick','Radiant','Shining','Talented','Unique','Vibrant','Warm','Zealous',
  'Amazing','Brilliant','Courageous','Diligent','Elegant','Faithful','Graceful','Honest',
  'Inspired','Joyful','Keen','Lively','Magnificent','Neat','Optimistic','Peaceful','Quality',
  'Reliable','Sincere','Thoughtful','Valiant','Worthy','Excellent','Superb','Terrific','Wonderful',
  'Admirable','Creative','Dynamic','Empathetic','Fearless','Generous','Humble','Innovative',
  'Just','Knowledgeable','Loving','Mighty','Nurturing','Open','Powerful','Spirited','Triumphant',
  'Understanding','Victorious','Winning','Youthful','Zesty'
];

const NOUNS = [
  'Star','Moon','Sun','Sky','Cloud','Rainbow','Dawn','Dusk','Crystal','Gem','Jewel','Pearl',
  'Diamond','Ruby','Sapphire','Emerald','River','Ocean','Mountain','Valley','Forest','Garden',
  'Meadow','Haven','Dream','Hope','Joy','Peace','Love','Light','Grace','Glory','Truth','Wisdom',
  'Knowledge','Justice','Valor','Honor','Pride','Faith','Trust','Unity','Power','Strength',
  'Courage','Victory','Triumph','Tower','Castle','Palace','Temple','Bridge','Gate','Key','Crown',
  'Knight','Hero','Champion','Guardian','Warrior','Scholar','Sage','Mystic','Blossom','Flower',
  'Rose','Lily','Iris','Orchid','Lotus','Violet','Willow','Oak','Pine','Maple','Cedar','Birch',
  'Holly','Ivy','Gold','Silver','Bronze','Stone','Iron','Steel','Copper','Water','Fire','Earth',
  'Wind','Thunder','Lightning','Aurora','Comet','Nova','Pulsar','Quasar','Nebula','Galaxy',
  'Cosmos','Eclipse','Solstice'
];

/**
 * Generates a memorable password: Adjective + Noun + 2-digit number.
 * e.g. "VibrantChampion64"
 */
export function generateSecurePassword(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}${n}${Math.floor(10 + Math.random() * 89)}`;
}

/**
 * Alternative password style: LastName + 4-digit + "!"
 * Kept for parity with the older StudentCredentials code path.
 */
export function generateLastNamePassword(lastName: string): string {
  const l = (lastName || 'student').replace(/[^a-zA-Z]/g, '') || 'Student';
  return `${l}${Math.floor(1000 + Math.random() * 9000)}!`;
}