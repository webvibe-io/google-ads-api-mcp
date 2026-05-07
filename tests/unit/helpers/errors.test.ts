import { describe, it, expect } from 'vitest';
import { mapGoogleAdsError } from '../../../src/helpers/errors.js';

describe('mapGoogleAdsError', () => {
  it('extracts error details from a GoogleAdsFailure shape', () => {
    const fakeError = {
      errors: [
        {
          error_code: { authentication_error: 'AUTHENTICATION_ERROR' },
          message: 'Invalid credentials.',
          location: { field_path_elements: [{ field_name: 'customer_id' }] },
          trigger: { string_value: '1234567890' },
        },
      ],
      request_id: 'abc-123',
    };
    const result = mapGoogleAdsError(fakeError);
    expect(result).toEqual({
      success: false,
      error: {
        code: 'AUTHENTICATION_ERROR',
        message: 'Invalid credentials.',
        location: 'customer_id',
        trigger: '1234567890',
        request_id: 'abc-123',
      },
    });
  });

  it('handles plain Error objects', () => {
    const err = new Error('boom');
    const result = mapGoogleAdsError(err);
    expect(result.success).toBe(false);
    expect(result.error.message).toBe('boom');
    expect(result.error.code).toBe('UNKNOWN');
  });

  it('handles unknown shapes', () => {
    const result = mapGoogleAdsError('weird string error');
    expect(result.success).toBe(false);
    expect(result.error.code).toBe('UNKNOWN');
    expect(result.error.message).toContain('weird string error');
  });

  it('joins multiple field_path_elements with dots', () => {
    const fakeError = {
      errors: [
        {
          error_code: { quota_error: 'RESOURCE_EXHAUSTED' },
          message: 'Quota exceeded.',
          location: {
            field_path_elements: [
              { field_name: 'operations' },
              { index: 0 },
              { field_name: 'create' },
            ],
          },
        },
      ],
    };
    const result = mapGoogleAdsError(fakeError);
    expect(result.error.location).toBe('operations.0.create');
  });
});
