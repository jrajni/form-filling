import { INDIAN_MOBILE_ERROR, normalizeIndianMobileNumber } from '../auth/phone';

export function parseNewPatient(formData: FormData) {
  const name = formData.get('fullName');
  const phone = formData.get('phone');
  const fullName = typeof name === 'string' ? name.trim() : '';

  if (!fullName || Array.from(fullName).length > 120) {
    return { error: 'Enter a full name of up to 120 characters.' } as const;
  }
  const mobile = typeof phone === 'string' ? normalizeIndianMobileNumber(phone) : null;
  if (!mobile) return { error: INDIAN_MOBILE_ERROR } as const;

  return { fullName, mobile } as const;
}
