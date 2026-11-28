import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ALLOWED = 'https://app.example.com';
const SECOND_ALLOWED = 'https://other.example.com';

let app: Express;

beforeAll(async () => {
  // app.ts reads CORS_ORIGIN when it is imported, so the variable is set first.
  // The trailing slash and the spaces check that the list is cleaned up.
  vi.stubEnv('CORS_ORIGIN', `${ALLOWED}/ , ${SECOND_ALLOWED}`);
  ({ default: app } = await import('../src/app'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('CORS allowlist', () => {
  it('answers an allowed origin with that origin', async () => {
    const res = await request(app).get('/health').set('Origin', ALLOWED);

    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
  });

  it('answers the second allowed origin too', async () => {
    const res = await request(app).get('/health').set('Origin', SECOND_ALLOWED);

    expect(res.headers['access-control-allow-origin']).toBe(SECOND_ALLOWED);
  });

  it('gives no permission to a website that is not listed', async () => {
    const res = await request(app).get('/health').set('Origin', 'https://evil.example.com');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does not accept a domain that only starts with an allowed one', async () => {
    const res = await request(app).get('/health').set('Origin', `${ALLOWED}.evil.com`);

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('still answers requests that have no Origin header, like curl', async () => {
    const res = await request(app).get('/health');

    expect([200, 503]).toContain(res.status);
    expect(res.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('answers the preflight of a PATCH request from an allowed origin', async () => {
    const res = await request(app)
      .options('/api/tasks/123/status')
      .set('Origin', ALLOWED)
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
  });

  it('gives no permission in the preflight to a website that is not listed', async () => {
    const res = await request(app)
      .options('/api/tasks/123/status')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'PATCH');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});