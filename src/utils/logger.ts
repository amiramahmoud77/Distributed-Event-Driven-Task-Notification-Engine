import winston from 'winston';

const isProduction = process.env.NODE_ENV === 'production';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'task-engine-service' },
  // In production a hosting platform collects what the app prints, so no log files are written.
  transports: isProduction
    ? []
    : [
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' }),
      ],
});

// Always print to the console. Production prints JSON lines, development prints colored text.
logger.add(
  new winston.transports.Console(
    isProduction
      ? {}
      : {
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          ),
        }
  )
);

export default logger;