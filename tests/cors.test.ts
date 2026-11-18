import { describe, expect, it } from 'vitest';
import { getAllowedOrigins } from '../src/config/cors';

describe('getAllowedOrigins', () => {
  it('returns an empty list when the variable is not set', () => {
    expect(getAllowedOrigins(undefined)).toEqual([]);
    expect(getAllowedOrigins('')).toEqual([]);
  });

  it('returns one origin', () => {
    expect(getAllowedOrigins('https://app.example.com')).toEqual(['https://app.example.com']);
  });

  it('splits a comma separated list and trims spaces', () => {
    expect(getAllowedOrigins('https://a.example.com , https://b.example.com')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('ignores empty entries', () => {
    expect(getAllowedOrigins('https://a.example.com,, ,')).toEqual(['https://a.example.com']);
  });

  it('removes a trailing slash, because browsers send the origin without one', () => {
    expect(getAllowedOrigins('https://a.example.com/')).toEqual(['https://a.example.com']);
  });
});