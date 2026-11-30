'use client';

import { TextInput } from '@mantine/core';
import { INDIAN_MOBILE_ERROR, INDIAN_MOBILE_PATTERN, INDIAN_MOBILE_PREFIX } from './phone';

export function IndianMobileInput({ autoComplete = 'tel-national' }: { autoComplete?: string }) {
  return (
    <TextInput
      autoComplete={autoComplete}
      description="Enter 10 digits after +91."
      inputMode="numeric"
      label="Mobile number"
      leftSection={<span aria-hidden="true">{INDIAN_MOBILE_PREFIX}</span>}
      leftSectionPointerEvents="none"
      leftSectionWidth={52}
      name="phone"
      pattern={INDIAN_MOBILE_PATTERN}
      required
      size="md"
      title={INDIAN_MOBILE_ERROR}
      type="tel"
    />
  );
}
