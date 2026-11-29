import type {MouseEventHandler} from 'react';
import type {ClientUser} from '../../state/users/usersReducer';

import avatarIcons, {SPECIAL} from '../../assets/avatars';

import {StyledAvatar} from './_styled';

/**
 * The parts of a user that determine the avatar image. "avatar" may be missing (e.g. for the dummy users in the hints).
 */
export type AvatarUser = Pick<ClientUser, 'email' | 'emailHash'> &
  Partial<Pick<ClientUser, 'avatar'>>;

interface AvatarProps {
  user: AvatarUser;
  isOwn?: boolean;
  shaded?: boolean;
  onClick?: MouseEventHandler<HTMLImageElement>;
}

const Avatar = ({user, isOwn, shaded, onClick}: AvatarProps) => (
  <StyledAvatar
    className="avatar"
    src={getImageSource(user)}
    $isOwn={isOwn}
    $shaded={shaded}
    onClick={onClick}
  />
);

function getImageSource(user: AvatarUser): string {
  if (user.email) {
    return `https://www.gravatar.com/avatar/${user.emailHash}?size=60`; // the gravatar case
  } else if (user.avatar) {
    return user.avatar === -1 ? SPECIAL : avatarIcons[user.avatar % avatarIcons.length];
  } else {
    return avatarIcons[0];
  }
}

export default Avatar;
