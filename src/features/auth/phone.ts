export function normalizePhoneNumber(input: string): string | null {
  const phone = input.trim().replace(/[ ().-]/g, '');
  return /^\+[1-9][0-9]{6,14}$/.test(phone) ? phone : null;
}

export const INDIAN_MOBILE_PREFIX = '+91';
export const INDIAN_MOBILE_PATTERN = '[6-9][0-9]{9}';
export const INDIAN_MOBILE_ERROR = 'Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9.';

const indianMobilePattern = new RegExp(`^${INDIAN_MOBILE_PATTERN}$`);

export function normalizeIndianMobileNumber(input: string): string | null {
  return indianMobilePattern.test(input) ? `${INDIAN_MOBILE_PREFIX}${input}` : null;
}
