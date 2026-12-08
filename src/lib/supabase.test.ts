import { describe, expect, it } from 'vitest';
import { errorMessage, isEmailRateLimitError } from './supabase';

describe('errorMessage', () => {
  it('surfaces message objects returned by Supabase', () => {
    expect(errorMessage({ code: 'PGRST205', message: 'Table missing' })).toBe('Table missing');
  });

  it('uses the contextual fallback for unknown errors', () => {
    expect(errorMessage(null, 'Catalog unavailable')).toBe('Catalog unavailable');
  });
});

describe('isEmailRateLimitError', () => {
  it('recognizes Supabase email rate-limit codes and messages', () => {
    expect(isEmailRateLimitError({ code: 'over_email_send_rate_limit' })).toBe(true);
    expect(isEmailRateLimitError({ message: 'Email rate limit exceeded' })).toBe(true);
  });

  it('does not classify unrelated errors as email rate limits', () => {
    expect(isEmailRateLimitError({ code: 'invalid_credentials', message: 'Invalid login' })).toBe(false);
  });
});
