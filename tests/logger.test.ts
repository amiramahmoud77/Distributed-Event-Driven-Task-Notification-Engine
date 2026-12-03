import { afterEach, describe, expect, it, vi } from 'vitest';

// The logger reads NODE_ENV when the module loads, so each test loads it fresh.
const loadLogger = async (nodeEnv: string) => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', nodeEnv);
  const { default: logger } = await import('../src/utils/logger');
  return logger;
};

const transportNames = (logger: { transports: unknown[] }): string[] =>
  logger.transports.map((transport) => (transport as object).constructor.name);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('logger transports', () => {
  it('only prints to the console in production, with no log files', async () => {
    const logger = await loadLogger('production');

    expect(transportNames(logger)).toEqual(['Console']);
  });

  it('prints to the console and writes two files in development', async () => {
    const logger = await loadLogger('development');

    expect(transportNames(logger).sort()).toEqual(['Console', 'File', 'File']);
  });
});