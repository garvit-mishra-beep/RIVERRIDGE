import { Router, Request, Response } from 'express';
import { checkDatabaseConnection } from '../lib/db';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';
import { SystemHealthResponse } from '@riverridge/shared-types';

export const healthRouter = Router();

const startTime = Date.now();

healthRouter.get('/health', async (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] as string;

  // Non-destructive probe executing `SELECT 1` without requiring application tables
  const { connected, latencyMs } = await checkDatabaseConnection();
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  const healthData: SystemHealthResponse = {
    status: connected ? 'healthy' : 'degraded',
    version: '0.1.1-phase01.1',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds,
    timestamp: new Date().toISOString(),
    database: {
      status: connected ? 'connected' : 'disconnected',
      latencyMs,
    },
    services: {
      api: true,
      database: connected,
    },
  };

  if (!connected) {
    res.status(503).json(
      createErrorResponse('ERR_SERVICE_DEGRADED', 'Database connectivity unavailable.', {
        requestId,
      })
    );
    return;
  }

  res.status(200).json(createSuccessResponse(healthData, { requestId }));
});

healthRouter.get('/ready', async (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] as string;
  const { connected, latencyMs } = await checkDatabaseConnection();

  if (!connected) {
    res.status(503).json(
      createErrorResponse('ERR_NOT_READY', 'Service not ready: database unavailable.', {
        requestId,
      })
    );
    return;
  }

  res.status(200).json(
    createSuccessResponse(
      {
        ready: true,
        database: { status: 'connected', latencyMs },
        timestamp: new Date().toISOString(),
      },
      { requestId }
    )
  );
});
