// One place that decides how to connect to Redis.
// The API (queue) and the worker both use it, so they can never disagree.
// Local development needs only host and port. A managed Redis (for example
// Redis Cloud) also needs a username and a password.
export const getRedisConnection = (env: NodeJS.ProcessEnv = process.env) => ({
  host: env.REDIS_HOST || 'localhost',
  port: Number(env.REDIS_PORT) || 6379,
  // Left undefined when not set, so local Redis without a password keeps working.
  username: env.REDIS_USERNAME || undefined,
  password: env.REDIS_PASSWORD || undefined,
});