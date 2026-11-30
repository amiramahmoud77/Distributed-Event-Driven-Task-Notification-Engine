import { describe, expect, it } from 'vitest';
import { getRedisConnection } from '../src/config/redis';

describe('getRedisConnection', () => {
  it('uses local defaults when nothing is set', () => {
    expect(getRedisConnection({})).toEqual({
      host: 'localhost',
      port: 6379,
      username: undefined,
      password: undefined,
    });
  });

  it('reads host and port', () => {
    const connection = getRedisConnection({ REDIS_HOST: 'redis', REDIS_PORT: '16379' });

    expect(connection.host).toBe('redis');
    expect(connection.port).toBe(16379);
  });

  it('reads the username and the password of a managed Redis', () => {
    const connection = getRedisConnection({
      REDIS_HOST: 'redis.example.com',
      REDIS_PORT: '12345',
      REDIS_USERNAME: 'default',
      REDIS_PASSWORD: 'secret',
    });

    expect(connection.username).toBe('default');
    expect(connection.password).toBe('secret');
  });

  it('treats empty credentials as not set', () => {
    const connection = getRedisConnection({ REDIS_USERNAME: '', REDIS_PASSWORD: '' });

    expect(connection.username).toBeUndefined();
    expect(connection.password).toBeUndefined();
  });

  it('falls back to the default port when the port is not a number', () => {
    expect(getRedisConnection({ REDIS_PORT: 'abc' }).port).toBe(6379);
  });
});