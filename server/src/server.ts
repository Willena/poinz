import 'dotenv/config';

import path from 'path';
import http from 'http';
import * as url from 'url';
import express from 'express';
import sslifyEnforce from 'express-sslify';

import settings from './settings.js';
import socketServer from './socketServer.js';
import getLogger from './getLogger.js';
import restApiFactory from './restApi/rest.js';
import roomsStoreFactory from './store/roomStoreFactory.js';
import {shutdownAnalytics} from './analytics.js';

const LOGGER = getLogger('server');

startup().catch((err: Error) => {
  LOGGER.error('Could not start up! ' + err.message);
  process.exit(1);
});

async function startup(): Promise<void> {
  const store = await roomsStoreFactory(settings.persistentStore);
  const app = express();

  // Middleware to capture X-Username header from OAuth Proxy
  app.use((req, _res, next) => {
    const xUser = req.get(process.env.X_USERNAME_HEADER || 'X-Auth-Username');
    if (xUser) {
      req.authenticatedUser = xUser;
    }
    next();
  });

  if (process.env.NODE_ENV === 'production') {
    LOGGER.info('enabling HTTPS enforce...');
    app.use(sslifyEnforce.HTTPS({trustProtoHeader: true}));
  }

  // setup REST api
  restApiFactory(app, store);

  const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

  // serve static client files
  app.use(express.static(path.resolve(__dirname, '../public')));

  // enable html5 history mode by "forwarding" every unmatched route to the index.html file
  app.get('*', (_request, response) =>
    response.sendFile(path.resolve(__dirname, '../public/index.html'))
  );

  const httpServer = http.createServer(app);
  socketServer.init(httpServer, store);

  httpServer.listen(settings.serverPort, () =>
    LOGGER.info(`-- SERVER STARTED -- (${settings.serverPort})`)
  );

  process.on('SIGINT', async () => {
    LOGGER.info('-- SERVER RECEIVED SIGINT, shutting down --');
    socketServer.close();
    await shutdownAnalytics();
    httpServer.close(() => process.exit(0));
  });
}
