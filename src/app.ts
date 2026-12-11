import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { getAllowedOrigins } from './config/cors';
import { setupSwagger } from './config/swagger';
import { globalErrorHandler } from './middlewares/error.middleware';
import authRoutes from './routes/auth.routes';
import taskRoutes from './routes/task.routes';
import companyRoutes from './routes/company.routes';
import projectRoutes from './routes/project.routes';

const app = express();

// Behind a hosting platform's proxy, the real client address arrives in X-Forwarded-For.
// TRUST_PROXY is the number of proxies in front of the app (1 on most platforms).
// It is off by default: trusting that header without a proxy lets anyone fake an address
// and get around the rate limiter.
const trustedProxies = Number(process.env.TRUST_PROXY);
if (trustedProxies > 0) {
  app.set('trust proxy', trustedProxies);
}

const allowedOrigins = getAllowedOrigins(process.env.CORS_ORIGIN);

app.use(cors({
  // Only the websites listed in CORS_ORIGIN may call the API from a browser.
  // Requests without an Origin header (curl, server to server) are not browser
  // cross-origin requests, so they pass. With the variable empty no website is allowed,
  // which is fine in development because the Vite proxy makes the frontend requests
  // same-origin.
  origin: (origin, callback) => {
    callback(null, !origin || allowedOrigins.includes(origin));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(helmet());

// Health check for the platform that runs the container. It sits before the rate
// limiter, so frequent checks are never blocked, and it answers 503 when MongoDB is down.
app.get('/health', (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected',
  });
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // The number of requests one address can make in the window. RATE_LIMIT_MAX can change it,
  // for example in tests that send many requests. It defaults to 100.
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many requests from this IP, please try again after 15 minutes!',
  },
});

app.use('/api', limiter);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/projects', projectRoutes);

setupSwagger(app);

app.use(globalErrorHandler);

export default app;