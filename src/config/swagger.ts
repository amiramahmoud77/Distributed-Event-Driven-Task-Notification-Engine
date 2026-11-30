import { Express } from 'express';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

// The public address of the API, used by "Try it out" in the docs.
// Set API_PUBLIC_URL in production (for example https://my-api.onrender.com).
const serverUrl = (process.env.API_PUBLIC_URL || 'http://localhost:5000').replace(/\/+$/, '');

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Distributed Event-Driven Task & Notification Engine API',
      version: '1.0.0',
      description: 'Enterprise-level API documentation with Node.js, TypeScript, Express, and BullMQ',
    },
    servers: [
      {
        url: serverUrl,
        description: process.env.API_PUBLIC_URL ? 'API Server' : 'Development Server',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'fail',
            },
            message: {
              type: 'string',
              example: 'Resource not found or invalid input',
            },
          },
        },
      },
    },
  },
  apis: ['./src/docs/*.yaml', './src/routes/*.ts', './src/controllers/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

export const setupSwagger = (app: Express): void => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  console.log(`Swagger Docs available at ${serverUrl}/api-docs`);
};