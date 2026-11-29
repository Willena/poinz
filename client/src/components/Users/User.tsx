import {useState, useRef, useContext} from 'react';

import {getSelectedStory, isAStorySelected} from '../../state/stories/storiesSelectors';
import {getMatchingCardConfig} from '../../state/room/roomSelectors';
import {getOwnUserId} from '../../state/users/usersSelectors';
import {L10nContext} from '../../services/l10n';
import {useAppDispatch, useAppSelector} from '../../state/hooks';
import type {UserEstimation} from '../../state/estimations/estimationsReducer';
import type {ClientUser} from '../../state/users/usersReducer';
import {getEstimationsForCurrentlySelectedStory} from '../../state/estimations/estimationsSelectors';
import {kick, toggleExcluded} from '../../state/actions/commandActions';
import Avatar from '../common/Avatar';
import UserEstimationCard from './UserEstimationCard';
import useOutsideClick from '../common/useOutsideClick';

import {
  StyledUser,
  StyledUserBadge,
  StyledUserQuickMenu,
  StyledUserName,
  StyledEyeIcon
} from './_styled';

interface UserProps {
  user: ClientUser;
}

const User = ({user}: UserProps) => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();
  const quickMenuRef = useRef<HTMLSpanElement>(null);

  const estimationsForStory = useAppSelector(getEstimationsForCurrentlySelectedStory);
  const userEstimation: UserEstimation | undefined =
    estimationsForStory && estimationsForStory[user.id];
  const userHasEstimation = userEstimation !== undefined;
  const matchingCardConfig = useAppSelector((state) =>
    userEstimation ? getMatchingCardConfig(state, userEstimation.value) : undefined
  );
  const ownUserId = useAppSelector(getOwnUserId);
  const selectedStory = useAppSelector((state) =>
    isAStorySelected(state) ? getSelectedStory(state) : undefined
  );

  const isOwnUser = user.id === ownUserId;
  const isExcluded = user.excluded;
  const isDisconnected = user.disconnected;
  const revealed = selectedStory && selectedStory.revealed;

  useOutsideClick(quickMenuRef, () => setQuickMenuShown(false));

  const [quickMenuShown, setQuickMenuShown] = useState(false);

  const handleKick = (userId: string) => dispatch(kick(userId));
  const handleToggleExcluded = (userId: string) => dispatch(toggleExcluded(userId));

  const onEyeIconClick = () => {
    handleToggleExcluded(user.id);
    setQuickMenuShown(false);
  };

  return (
    <StyledUser data-testid="user" $isOwn={isOwnUser} $shaded={isDisconnected || quickMenuShown}>
      <StyledUserBadge>
        {isExcluded && <i className="icon-eye"></i>}
        {isDisconnected && <i className="icon-flash"></i>}
      </StyledUserBadge>

      <Avatar
        onClick={() => setQuickMenuShown(true)}
        user={user}
        isOwn={user.id === ownUserId}
        shaded={isDisconnected || quickMenuShown}
      />
      <StyledUserName>{user.username || '-'}</StyledUserName>

      {quickMenuShown && (
        <StyledUserQuickMenu ref={quickMenuRef}>
          <StyledEyeIcon
            $active={isExcluded}
            className="icon-eye"
            onClick={onEyeIconClick}
            title={t('markSpectator')}
          ></StyledEyeIcon>

          {!isOwnUser && (
            <i
              className="icon-logout"
              onClick={() => handleKick(user.id)}
              title={t('kickUser')}
            ></i>
          )}
        </StyledUserQuickMenu>
      )}

      {selectedStory && (
        <UserEstimationCard
          isExcluded={isExcluded}
          userHasEstimation={userHasEstimation}
          userEstimation={userEstimation}
          revealed={revealed}
          matchingCardConfig={matchingCardConfig}
        />
      )}
    </StyledUser>
  );
};

export default User;
