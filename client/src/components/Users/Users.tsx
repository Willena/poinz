import User from './User';
import {getSortedUserArray} from '../../state/users/usersSelectors';
import {useAppSelector} from '../../state/hooks';

import {StyledUsers} from './_styled';

/**
 * The list of users (avatars) and their estimations.
 */
const Users = () => {
  const userArray = useAppSelector(getSortedUserArray);

  return (
    <StyledUsers data-testid="users">
      {userArray.map((user) => (
        <User key={'usr_' + user.id} user={user} />
      ))}
    </StyledUsers>
  );
};

export default Users;
