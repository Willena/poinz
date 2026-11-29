import type {AnyCommand, SetCardConfigItem} from '@poinz/shared';

import {findNextStoryIdToEstimate} from '../estimations/estimationsSelectors';
import appConfig from '../../services/appConfig';
import history from '../getBrowserHistory';
import {getOwnUserId, getOwnUserToken} from '../users/usersSelectors';
import {getSelectedStoryId} from '../stories/storiesSelectors';
import {getRoomId} from '../room/roomSelectors';
import {getJoinRoomId, getJoinUserdata} from '../joining/joiningSelectors';
import {
  trackRoomSettingsChanged,
  trackStoryCreated,
  trackStoryEdited,
  trackStoryTrashed,
  trackStoryRestored,
  trackNewEstimationRound
} from '../../services/tracking';
import type {JoinUserdata} from '../joining/joiningReducer';
import type {AppThunk, OutgoingCommand, SendCommand} from '../types';

/* TYPES */
export const COMMAND_SENT = 'COMMAND_SENT';
export const LOCATION_CHANGED = 'LOCATION_CHANGED';
export const JOIN_PROPERTIES_ADDED = 'JOIN_PROPERTIES_ADDED';

export interface CommandSentAction {
  type: typeof COMMAND_SENT;
  command: AnyCommand;
}

export interface LocationChangedAction {
  type: typeof LOCATION_CHANGED;
  pathname: string;
}

export interface JoinPropertiesAddedAction {
  type: typeof JOIN_PROPERTIES_ADDED;
  properties: JoinUserdata;
  roomId: string | undefined;
}

/**
 * The properties that can be passed to {@link joinIfReady}: any of the join userdata and the roomId.
 */
export type JoinProps = Partial<JoinUserdata> & {roomId?: string};

/* ACTION CREATORS */

/**
 * this is were we send different commands to the backend.
 * these are in fact action creators, since they all dispatch a "COMMAND_SENT" action..
 */

/**
 * We collect join-information (preset userId, preset Email, roomId, username) from the user in different views in the app.
 * From all these points, we can call {@link joinIfReady} and pass the properties we already have so far.
 */
export const joinIfReady =
  (joinProps: JoinProps): AppThunk =>
  (dispatch, getState, sendCommand) => {
    const state = getState();
    const roomId = joinProps.roomId ? joinProps.roomId.toLowerCase() : getJoinRoomId(state);
    delete joinProps.roomId;

    const joinUserdata: JoinUserdata = {
      ...getJoinUserdata(state),
      ...joinProps
    };

    dispatch({
      type: JOIN_PROPERTIES_ADDED,
      properties: joinUserdata,
      roomId
    });

    if (joinUserdata.username && roomId) {
      // if we have the two mandatory properties, we can join
      joinRoom(roomId, joinUserdata.username, joinUserdata, sendCommand);
    }
  };

/**
 * "location" changed in browser history.
 * - send "joinRoom" if path contains a roomId, but we have no room in state yet
 * - if we have a room in state but path is empty (landing page), send "leaveRoom"
 */
export const locationChanged =
  (pathname: string): AppThunk =>
  (dispatch, getState, sendCommand) => {
    const state = getState();
    const ourRoomId = getRoomId(state);

    if (!ourRoomId && isRoomIdGivenInPathname(pathname)) {
      joinIfReady({roomId: pathname.substring(1)})(dispatch, getState, sendCommand);
    } else if (ourRoomId && isEmptyPathname(pathname) && getOwnUserId(state)) {
      sendCommand({
        name: 'leaveRoom',
        payload: {}
      });
    }

    dispatch({
      type: LOCATION_CHANGED,
      pathname
    });
  };
const isRoomIdGivenInPathname = (pathname: string) =>
  pathname?.length > 1 && pathname.substring(1) !== appConfig.APP_STATUS_IDENTIFIER;
const isEmptyPathname = (pathname: string) => !pathname || pathname.length < 2;

export const onSocketConnect = (): AppThunk => (dispatch, getState, sendCommand) => {
  const state = getState();
  const ourRoomId = getRoomId(state);

  if (ourRoomId) {
    // the socket connected. since we have a roomId in our client-side state, we can assume this is a "re-connect"
    // make sure we are in sync again with the backend state. send a joinRoom command.
    joinIfReady({roomId: ourRoomId, token: getOwnUserToken(state)})(
      dispatch,
      getState,
      sendCommand
    );
  }
};

const joinRoom = (
  roomId: string,
  username: string,
  userdata: JoinUserdata,
  sendCommand: SendCommand
) => {
  const joinCommand: OutgoingCommand<'joinRoom'> = {
    name: 'joinRoom',
    roomId,
    payload: {
      username // only payload prop that is mandatory
    }
  };

  if (userdata.userId) {
    joinCommand.userId = userdata.userId;
  }
  if (userdata.email) {
    joinCommand.payload.email = userdata.email;
  }
  if (userdata.avatar) {
    joinCommand.payload.avatar = userdata.avatar;
  }
  if (userdata.password) {
    joinCommand.payload.password = userdata.password;
  }
  if (userdata.token) {
    joinCommand.payload.token = userdata.token;
  }

  sendCommand(joinCommand);
};

/*
 * technically not a "commandAction". but fits best in this file.
 */
export const leaveRoom = (): AppThunk => () => {
  // we only need to navigate to the landing page
  // locationChanged will trigger sending "leaveRoom" command to backend
  history.push('/');
};

export const addStory =
  (title: string, description = ''): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const hasDescription = description.length > 0;

    trackStoryCreated({
      roomId: getRoomId(getState()),
      hasDescription,
      descriptionLength: description.length
    });

    sendCommand({
      name: 'addStory',
      payload: {
        title,
        description
      }
    });
  };

export const selectStory =
  (storyId: string): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const state = getState();
    if (getSelectedStoryId(state) === storyId) {
      return;
    }

    sendCommand({
      name: 'selectStory',
      payload: {
        storyId
      }
    });
  };

export const selectNextStory = (): AppThunk => (_dispatch, getState, sendCommand) => {
  const state = getState();
  const nextStoryId = findNextStoryIdToEstimate(state);

  if (nextStoryId) {
    sendCommand({
      name: 'selectStory',
      payload: {
        storyId: nextStoryId
      }
    });
  }
};

export const giveStoryEstimate =
  (value: number, confidence?: number): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const state = getState();
    sendCommand({
      name: 'giveStoryEstimate',
      payload: {
        storyId: getSelectedStoryId(state) as string, // the UI only offers estimating while a story is selected
        value,
        confidence
      }
    });
  };

export const settleEstimation =
  (storyId: string, value: number): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'settleEstimation',
      payload: {
        storyId,
        value
      }
    });
  };

export const setStoryValue =
  (storyId: string, value: number): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setStoryValue',
      payload: {
        storyId,
        value
      }
    });
  };

export const clearStoryEstimate = (): AppThunk => (_dispatch, getState, sendCommand) => {
  const state = getState();
  sendCommand({
    name: 'clearStoryEstimate',
    payload: {
      storyId: getSelectedStoryId(state) as string // the UI only offers clearing while a story is selected
    }
  });
};

export const newEstimationRound =
  (storyId: string): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    trackNewEstimationRound({
      roomId: getRoomId(getState())
    });

    sendCommand({
      name: 'newEstimationRound',
      payload: {
        storyId: storyId
      }
    });
  };

export const reveal =
  (storyId: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'reveal',
      payload: {
        storyId: storyId
      }
    });
  };

export const setUsername =
  (username: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setUsername',
      payload: {
        username: username
      }
    });
  };

export const setEmail =
  (email: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setEmail',
      payload: {
        email: email
      }
    });
  };

export const setAvatar =
  (avatar: number): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setAvatar',
      payload: {
        avatar
      }
    });
  };

export const toggleExcluded =
  (userId: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'toggleExclude',
      payload: {userId}
    });
  };

/* these three properties are set with "setRoomConfig" command */

export const setRoomConfigToggleAutoReveal = (): AppThunk => (_dispatch, getState, sendCommand) => {
  const {room} = getState();
  const newAutoReveal = !room.autoReveal;

  trackRoomSettingsChanged({
    roomId: room.roomId,
    setting: 'autoReveal',
    newValue: newAutoReveal
  });

  sendCommand({
    name: 'setRoomConfig',
    payload: {
      autoReveal: newAutoReveal,
      withConfidence: room.withConfidence,
      issueTrackingUrl: room.issueTrackingUrl
    }
  });
};

export const setRoomConfigToggleConfidence = (): AppThunk => (_dispatch, getState, sendCommand) => {
  const {room} = getState();
  const newWithConfidence = !room.withConfidence;

  trackRoomSettingsChanged({
    roomId: room.roomId,
    setting: 'confidence',
    newValue: newWithConfidence
  });

  sendCommand({
    name: 'setRoomConfig',
    payload: {
      autoReveal: room.autoReveal,
      withConfidence: newWithConfidence,
      issueTrackingUrl: room.issueTrackingUrl
    }
  });
};

export const setRoomConfigIssueTrackingUrl =
  (url = ''): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const {room} = getState();

    trackRoomSettingsChanged({
      roomId: room.roomId,
      setting: 'issueTracking',
      newValue: url
    });

    sendCommand({
      name: 'setRoomConfig',
      payload: {
        autoReveal: room.autoReveal,
        withConfidence: room.withConfidence,
        issueTrackingUrl: url
      }
    });
  };

export const kick =
  (userId: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'kick',
      payload: {
        userId
      }
    });
  };

export const changeStory =
  (storyId: string, title: string, description = ''): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const state = getState();
    const story = state.stories.storiesById[storyId];
    const titleChanged = story.title !== title;
    const descriptionChanged = story.description !== description;

    trackStoryEdited({
      roomId: getRoomId(state),
      storyId,
      fieldChanged:
        titleChanged && descriptionChanged ? 'both' : titleChanged ? 'title' : 'description'
    });

    sendCommand({
      name: 'changeStory',
      payload: {
        storyId,
        title,
        description
      }
    });
  };

export const setSortOrder =
  (storyIds: string[]): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setSortOrder',
      payload: {
        sortOrder: storyIds
      }
    });
  };

export const trashStories =
  (storyIds: string[]): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    storyIds.forEach((id) =>
      sendCommand({
        name: 'trashStory',
        payload: {
          storyId: id
        }
      })
    );
  };

export const trashStory =
  (storyId: string): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const state = getState();
    const story = state.stories.storiesById[storyId];

    trackStoryTrashed({
      roomId: getRoomId(state),
      storyId,
      hadConsensus: !!story.consensus,
      storyLifetimeMinutes: Math.floor((Date.now() - story.createdAt) / 60000)
    });

    sendCommand({
      name: 'trashStory',
      payload: {
        storyId
      }
    });
  };

export const restoreStory =
  (storyId: string): AppThunk =>
  (_dispatch, getState, sendCommand) => {
    const state = getState();
    const story = state.stories.storiesById[storyId];

    trackStoryRestored({
      roomId: getRoomId(state),
      storyId,
      // "trashedAt" is never set on stories in our state (thus NaN). Behavior kept as is.
      timeInTrashMinutes: Math.floor((Date.now() - (story.trashedAt as number)) / 60000)
    });

    sendCommand({
      name: 'restoreStory',
      payload: {
        storyId
      }
    });
  };

export const deleteStory =
  (storyId: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'deleteStory',
      payload: {
        storyId
      }
    });
  };

export const setCardConfig =
  (cardConfig: SetCardConfigItem[] = []): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setCardConfig',
      payload: {
        cardConfig
      }
    });
  };

export const setPassword =
  (password?: string): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    sendCommand({
      name: 'setPassword',
      payload: {
        password
      }
    });
  };

export const importCsvFile =
  (file: File): AppThunk =>
  (_dispatch, _getState, sendCommand) => {
    readDroppedFile(file).then((content) => {
      sendCommand({
        name: 'importStories',
        payload: {
          data: content
        }
      });
    });
  };

function readDroppedFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onabort = () => reject('aborted');
    reader.onerror = () => reject('error');
    reader.onload = () => resolve(reader.result as string); // we use "readAsDataURL", thus the result is a string

    reader.readAsDataURL(file);
  });
}
