import { describe, expect, it } from 'vitest';
import { friendlyErrorMessage, friendlyFieldMessage } from './client';
import { ERROR_STRINGS as E } from '../strings/errors';

describe('error catalogue (UI fix wave 2)', () => {
  it('turns Bean Validation texts into plain sentences', () => {
    expect(friendlyFieldMessage('must not be blank')).toBe('This field is required.');
    expect(friendlyFieldMessage('must not be null')).toBe('This field is required.');
    expect(friendlyFieldMessage('must be a well-formed email address')).toBe('Enter a valid email address.');
    expect(friendlyFieldMessage('size must be between 0 and 200')).toBe('Use at most 200 characters.');
    expect(friendlyFieldMessage('size must be between 10 and 2000')).toBe('Use between 10 and 2000 characters.');
    expect(friendlyFieldMessage('must be greater than or equal to 1')).toBe('Enter 1 or more.');
    expect(friendlyFieldMessage('must be less than or equal to 100.0')).toBe('Enter 100 or less.');
    expect(friendlyFieldMessage('expiryDate must be after packDate')).toBe('The expiry date must be after the pack date.');
  });

  it('keeps messages the server already writes for people', () => {
    expect(friendlyFieldMessage('Enter the buyer.')).toBe('Enter the buyer.');
    expect(friendlyErrorMessage('BATCH_EXPIRED', 'Expired: cannot be dispatched.')).toBe('Expired: cannot be dispatched.');
  });

  it('replaces technical summaries and missing messages with the catalogue sentence', () => {
    expect(friendlyErrorMessage('VALIDATION_ERROR', 'Validation failed')).toBe(E.byCode.VALIDATION_ERROR);
    expect(friendlyErrorMessage('INTERNAL_ERROR', 'An internal error occurred. Please contact support.')).toBe(
      E.byCode.INTERNAL_ERROR
    );
    expect(friendlyErrorMessage('SOMETHING_NEW', undefined)).toBe(E.generic);
  });
});
