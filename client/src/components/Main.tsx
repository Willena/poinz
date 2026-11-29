import Room from './Room/Room';
import WhoAreYou from './Landing/WhoAreYou';
import AppStatus from './AppStatus/AppStatus';
import Landing from './Landing/Landing';
import appConfig from '../services/appConfig';
import {useAppSelector} from '../state/hooks';
import RoomProtected from './Landing/RoomProtected';
import {getOwnUserId, getUserCount} from '../state/users/usersSelectors';
import {getRoomId} from '../state/room/roomSelectors';
import {getJoinRoomId, getJoinUserdata, hasJoinFailedAuth} from '../state/joining/joiningSelectors';

const getNormalizedRoomId = (pathname: string | undefined) => (pathname ? pathname.substr(1) : '');

/**
 * The Main component switches between top-level views (somewhat a basic routing).
 */
const Main = () => {
  const roomId = useAppSelector(getRoomId);
  const userCount = useAppSelector(getUserCount);
  const ownUserId = useAppSelector(getOwnUserId);
  const roomDataIsLoaded = roomId && userCount > 0 && !!ownUserId;

  const joinUserdata = useAppSelector(getJoinUserdata);
  const joinRoomId = useAppSelector(getJoinRoomId);
  const failedAuth = useAppSelector(hasJoinFailedAuth);
  const pathname = useAppSelector((state) => state.ui.pathname);
  const isAppStatusUrlPath = getNormalizedRoomId(pathname) === appConfig.APP_STATUS_IDENTIFIER;

  if (isAppStatusUrlPath) {
    return <AppStatus />;
  } else if (failedAuth) {
    return <RoomProtected />;
  } else if (roomDataIsLoaded) {
    return <Room roomId={roomId} />;
  } else if (joinRoomId && !joinUserdata.username) {
    return <WhoAreYou />;
  } else {
    return <Landing />;
  }
};

export default Main;
