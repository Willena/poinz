import Avatar from '../common/Avatar';
import {hideNewUserHints} from '../../state/actions/uiStateActions';
import {useAppDispatch, useAppSelector} from '../../state/hooks';

import {StyledFeedbackHint} from './_styled';

const FeedbackHint = () => {
  const dispatch = useAppDispatch();
  const hintsHidden = useAppSelector((state) => state.ui.newUserHintHidden);
  const handleHideNewUserHints = () => dispatch(hideNewUserHints());

  if (hintsHidden) {
    return null;
  }

  return (
    <StyledFeedbackHint>
      <i className="icon-cancel hide-hints" onClick={handleHideNewUserHints}></i>
      <div style={{width: '45px'}}>
        <Avatar user={{email: 'set@zuehlke.com', emailHash: 'd2bb0fb7ae7e208f0a2384ec08d708ef'}} />
      </div>
      <div>
        Hey there! Do you use Poinz on a regular basis? I would be very interested in your{' '}
        <a href="https://github.com/Zuehlke/poinz/issues" target="_blank" rel="noopener noreferrer">
          feedback!
        </a>
      </div>
    </StyledFeedbackHint>
  );
};

export default FeedbackHint;
