import {useRef, useState} from 'react';

import Avatar from '../common/Avatar';
import {getOwnUser} from '../../state/users/usersSelectors';
import {getRoomId} from '../../state/room/roomSelectors';
import useOutsideClick from '../common/useOutsideClick';
import {useAppSelector} from '../../state/hooks';

import {StyledWhoAmI} from './_styled';
import {StyledDropdown} from '../common/_styled';

const WhoAmI = () => {
  const roomId = useAppSelector(getRoomId);
  const user = useAppSelector(getOwnUser);

  const roomUrl = `${window.location.origin}/${roomId}`;
  const whoamIRef = useRef<HTMLDivElement>(null);
  const [extended, setExtended] = useState(false);

  useOutsideClick(whoamIRef, () => setExtended(false));

  if (!user) {
    return null; // we are always in a room (and thus have a user) when this is rendered
  }

  return (
    <StyledWhoAmI data-testid="whoami" ref={whoamIRef}>
      <Avatar user={user} isOwn={false} shaded={false} onClick={() => setExtended(!extended)} />

      {extended && (
        <StyledDropdown data-testid="whoamiDropdown" className="pure-form">
          <div>
            <i className="icon-user" /> {user.username}
          </div>
          <div>
            <i className="icon-share" />
            <input
              type="text"
              defaultValue={roomUrl}
              readOnly
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
        </StyledDropdown>
      )}
    </StyledWhoAmI>
  );
};

export default WhoAmI;
