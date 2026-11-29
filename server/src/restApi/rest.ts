import express from 'express';
import type {Express, NextFunction, Request, Response} from 'express';
import bodyParser from 'body-parser';
import type {
  AppStatusDto,
  ClientConfigDto,
  ErrorMessageDto,
  RoomExportDto,
  RoomStateDto,
  WhoAmIDto
} from '@poinz/shared';

import {verifyJwt} from '../auth/jwtService.js';
import {mapAppStatusDto, mapRoomExportDto, mapRoomStateDto} from './dtoMapper.js';
import getLogger from '../getLogger.js';
import settings from '../settings.js';
import type {RoomsStore} from '../types.js';

const {json: jsonParser} = bodyParser;

const CLIENT_ERROR_LOGGER = getLogger('clientError');

/**
 * This module handles incoming requests to the REST api.
 *
 * Not a very extensive API... Most of the (user-interaction triggered) communication between client and server (story-, estimation- and user-related)
 * is done via websocket connection.
 *
 * @param app the express app object
 * @param store the roomsStore object
 */
export default function restApiFactory(app: Express, store: RoomsStore): void {
  const restRouter = express.Router();
  const jsonRequestBodyParser = jsonParser();

  app.use('/api', restRouter);

  restRouter.get('/whoami', (req, res: Response<WhoAmIDto>) => {
    res.json({
      username: req.authenticatedUser || null
    });
  });

  restRouter.get('/config', (_req, res: Response<ClientConfigDto>) => {
    res.json({
      sidePanelLinkPatterns: settings.sidePanelLinkPatterns
    });
  });

  restRouter.get('/status', async (req, res: Response<AppStatusDto>) => {
    // normalize query parameters
    // (the offset is only evaluated if a limit is given)
    const normalizedLimit = req.query.limit ? parseIntOrDefault(req.query.limit, 5000) : 5000;
    const normalizedOffset = req.query.limit ? parseIntOrDefault(req.query.offset, 0) : 0;
    const normalizedOnlyActiveRooms = req.query.onlyActive === 'true';

    const totalRoomCount = await store.getTotalRoomCount(normalizedOnlyActiveRooms);
    const rooms = await store.getRooms(
      normalizedLimit,
      normalizedOffset,
      normalizedOnlyActiveRooms
    );
    const status = mapAppStatusDto(rooms, totalRoomCount, store.getStoreType());
    res.json(status);
  });

  restRouter.post('/errorlog', jsonRequestBodyParser, async (req, res) => {
    validateSanitizeAndLogError(req.body);
    res.sendStatus(200);
  });

  restRouter.get(
    '/export/room/:roomId',
    userIdInRoomCheck,
    async (req, res: Response<RoomExportDto | ErrorMessageDto>) => {
      const room = await store.getRoomById(req.params.roomId);
      const roomExport = mapRoomExportDto(room);

      if (!roomExport) {
        res.status(404).json({message: 'room not found'});
        return;
      }

      res.json(roomExport);
    }
  );

  restRouter.get(
    '/room/:roomId',
    userIdInRoomCheck,
    async (req, res: Response<RoomStateDto | ErrorMessageDto>) => {
      const room = await store.getRoomById(req.params.roomId);
      const roomState = mapRoomStateDto(room);

      if (!roomState) {
        res.status(404).json({message: 'room not found'});
        return;
      }
      res.json(roomState);
    }
  );

  /**
   * Express middleware function for fetching/exporting rooms:
   * Checks if a valid JWT is passed in the request and that the specified user belongs to a specific room and is thus allowed to fetch information about this room.
   *
   * Use this middleware for routes with :roomId  path parameter!
   * Request is expected to specify Header Field "Authorization"
   * Value of Header Field "Authorization" must contain a valid (issued by us, not expired) JWT and match userId of one of the users in the room
   *
   * @param req
   * @param res
   * @param next
   */
  async function userIdInRoomCheck(
    req: Request<{roomId: string}>,
    res: Response<ErrorMessageDto>,
    next: NextFunction
  ): Promise<void> {
    const {
      params: {roomId}
    } = req;

    try {
      const isOK = await canUserReadRoom(roomId, req.get('Authorization'));
      if (isOK) {
        next();
      } else {
        res.status(403).json({message: 'Forbidden'});
      }
    } catch {
      res.status(404).json({message: 'room not found'});
    }
  }

  /**
   *
   * @param roomId
   * @param authorizationHeaderField
   */
  async function canUserReadRoom(
    roomId: string,
    authorizationHeaderField: string | undefined
  ): Promise<boolean> {
    if (!roomId) {
      throw new Error('no such room');
    }
    const room = await store.getRoomById(roomId);
    if (!room) {
      throw new Error('no such room');
    }
    if (!room.password) {
      return true;
    }

    if (!authorizationHeaderField || authorizationHeaderField.length < 8) {
      return false;
    }
    const token = authorizationHeaderField.substring(7);
    if (!token) {
      return false;
    }

    const tokenPayload = verifyJwt(token, roomId);
    if (!tokenPayload) {
      return false;
    }
    return !!room.users.find((usr) => usr.id === tokenPayload.sub);
  }

  function validateSanitizeAndLogError(requestBody: unknown): void {
    if (
      !requestBody ||
      typeof requestBody !== 'object' ||
      Object.keys(requestBody).length !== 2 ||
      !('type' in requestBody) ||
      !requestBody.type ||
      typeof requestBody.type !== 'string' ||
      !('error' in requestBody) ||
      typeof requestBody.error !== 'string'
    ) {
      return;
    }
    CLIENT_ERROR_LOGGER.warn(
      `${requestBody.type} ${requestBody.error.substring(0, 600).replace(/\n/g, ' ')}`
    );
  }
}

/**
 * Parses the given query parameter value as integer.
 * @param value The (untrusted) query parameter value
 * @param defaultValue returned if the value is not parseable
 */
function parseIntOrDefault(value: unknown, defaultValue: number): number {
  const parsed = parseInt(String(value), 10);
  return isNaN(parsed) ? defaultValue : parsed;
}
