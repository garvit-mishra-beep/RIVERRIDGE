import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app';
import { logger } from './middleware/logger';
import { PORTS, HOSTS } from '@riverridge/configuration';

const app = createApp();
const port = Number(process.env.PORT) || Number(process.env.API_PORT) || PORTS.API;
const host = process.env.HOST || HOSTS.LOOPBACK; // Strictly 127.0.0.1 loopback by default

app.listen(port, host, () => {
  logger.info({
    event: 'API_SERVER_STARTED',
    port,
    host,
    url: `http://${host}:${port}`,
    nodeEnv: process.env.NODE_ENV,
    message: `RIVERRIDGE Central API listening strictly on loopback http://${host}:${port}`,
  });
});
