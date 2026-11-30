import { Queue } from 'bullmq';
import { getRedisConnection } from '../config/redis';

export const taskQueue = new Queue('task-events', {
  connection: getRedisConnection(),
});