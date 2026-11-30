import { afterEach, describe, expect, it, vi } from 'vitest';

// The server URL is read when the module loads, so each test loads it fresh.
const loadServerUrl = async (): Promise<string | undefined> => {
  vi.resetModules();
  const { swaggerSpec } = await import('../src/config/swagger');
  const spec = swaggerSpec as { servers?: { url: string }[] };
  return spec.servers?.[0]?.url;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('swagger server url', () => {
  it('points to localhost when API_PUBLIC_URL is not set', async () => {
    vi.stubEnv('API_PUBLIC_URL', '');

    expect(await loadServerUrl()).toBe('http://localhost:5000');
  });

  it('uses API_PUBLIC_URL when it is set', async () => {
    vi.stubEnv('API_PUBLIC_URL', 'https://my-api.example.com');

    expect(await loadServerUrl()).toBe('https://my-api.example.com');
  });

  it('removes a trailing slash', async () => {
    vi.stubEnv('API_PUBLIC_URL', 'https://my-api.example.com/');

    expect(await loadServerUrl()).toBe('https://my-api.example.com');
  });
});