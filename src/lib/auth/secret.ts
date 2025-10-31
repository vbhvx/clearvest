const DEV_FALLBACK_SECRET = 'clearvest_dev_jwt_secret_key_needs_at_least_32_chars_2026';

/** The one place the signing secret is read. The fallback only applies outside production (dev and tests). */
export function signingSecretString(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
  return DEV_FALLBACK_SECRET;
}
