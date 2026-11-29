import {useState, useContext, useEffect} from 'react';
import type {ChangeEvent, KeyboardEvent} from 'react';
import type {SetCardConfigItem} from '@poinz/shared';

import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {L10nContext} from '../../services/l10n';
import {SIDEBAR_SETTINGS} from '../../state/actions/uiStateActions';
import {
  setCardConfig,
  setPassword,
  setRoomConfigToggleConfidence,
  setRoomConfigToggleAutoReveal,
  setRoomConfigIssueTrackingUrl
} from '../../state/actions/commandActions';
import PasswordField from '../common/PasswordField';
import RoomExportFileDownload from './RoomExportFileDownload';
import {getCardConfigInOrder, getRoomId} from '../../state/room/roomSelectors';
import {getCurrentSidebarIfAny} from '../../state/ui/uiSelectors';
import {CardConfigEditor} from './CardConfigEditor';

import {StyledExpandButton, StyledArea, StyledTextInput} from './_styled';
import {StyledSection} from '../common/_styled';

const RoomSettings = () => {
  const {t} = useContext(L10nContext);
  const dispatch = useAppDispatch();

  const shown = useAppSelector((state) => getCurrentSidebarIfAny(state) === SIDEBAR_SETTINGS);
  const autoReveal = useAppSelector((state) => state.room.autoReveal);
  const withConfidence = useAppSelector((state) => state.room.withConfidence);
  const issueTrackingUrl = useAppSelector((state) => state.room.issueTrackingUrl);
  const cardConfig = useAppSelector(getCardConfigInOrder);
  const roomId = useAppSelector(getRoomId);
  const passwordProtected = useAppSelector((state) => state.room.passwordProtected);

  const [customCardConfigExpanded, setCustomCardConfigExpanded] = useState(true);
  useEffect(() => {
    setCustomCardConfigExpanded(true);
  }, [shown]);

  const [myRoomPassword, setMyRoomPassword] = useState(''); // we never [can] pre-set the pw.
  const [myRoomPasswordRepeat, setMyRoomPasswordRepeat] = useState('');
  const [passwordsMatch, setPasswordsMatch] = useState(false);
  useEffect(() => {
    setMyRoomPassword('');
    setMyRoomPasswordRepeat('');
  }, [passwordProtected]);

  useEffect(() => {
    setPasswordsMatch(myRoomPasswordRepeat === myRoomPassword && myRoomPassword.length > 0);
  }, [myRoomPassword, myRoomPasswordRepeat]);

  // derive issueTrackingUrl for input field from prop
  const [myIssueTrackingUrl, setMyIssueTrackingUrl] = useState(issueTrackingUrl || '');
  useEffect(() => {
    setMyIssueTrackingUrl(issueTrackingUrl || '');
  }, [issueTrackingUrl]);

  const handleSetCardConfig = (cc?: SetCardConfigItem[]) => dispatch(setCardConfig(cc));
  const handleSetPassword = (pw?: string) => dispatch(setPassword(pw));
  const handleToggleConfidence = () => dispatch(setRoomConfigToggleConfidence());
  const handleToggleAutoReveal = () => dispatch(setRoomConfigToggleAutoReveal());
  const handleSetIssueTrackingUrl = (url?: string) => dispatch(setRoomConfigIssueTrackingUrl(url));

  const onRoomPasswordKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      savePassword();
    }
  };

  const savePassword = () => {
    if (passwordsMatch) {
      handleSetPassword(myRoomPassword);
    }
  };

  const clearPassword = () => {
    handleSetPassword('');
  };

  const onIssueTrackingUrlKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSetIssueTrackingUrl(myIssueTrackingUrl);
    }
  };

  return (
    <StyledArea>
      <h4>{t('room')}</h4>

      <StyledSection>
        <h5>{t('toggleAutoReveal')}</h5>
        {t('autoRevealInfo')}

        <p onClick={handleToggleAutoReveal} className="clickable" data-testid="toggleAutoReveal">
          <i className={autoReveal ? 'icon-check' : 'icon-check-empty'}></i> {t('autoReveal')}
        </p>
      </StyledSection>

      <StyledSection data-testid="sectionPasswordProtection">
        <h5>
          {t('passwordProtection')} {!passwordProtected && <i className="icon-lock-open-alt"></i>}{' '}
          {passwordProtected && <i className="icon-lock"></i>}
        </h5>
        {t('passwordProtectionInfo')}

        <div>
          {passwordProtected && <p>{t('roomIsProtected')}</p>}
          {!passwordProtected && <p>{t('roomIsNotProtected')}</p>}
          <StyledTextInput>
            <PasswordField
              data-testid="roomPasswordInput"
              onKeyPress={onRoomPasswordKeyPress}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setMyRoomPassword(e.target.value)}
              value={myRoomPassword}
              placeholder={t('setNewPassword')}
              isNewPassword={true}
            />
          </StyledTextInput>
          <StyledTextInput>
            <PasswordField
              data-testid="roomPasswordInputRepeat"
              onKeyPress={onRoomPasswordKeyPress}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setMyRoomPasswordRepeat(e.target.value)
              }
              value={myRoomPasswordRepeat}
              placeholder={t('repeatNewPassword')}
              isNewPassword={true}
            />
          </StyledTextInput>

          <button
            data-testid="savePasswordButton"
            className="pure-button pure-button-primary"
            onClick={savePassword}
            disabled={!passwordsMatch}
          >
            <i className="icon-floppy" />
          </button>

          {passwordProtected && (
            <button
              data-testid="clearPasswordButton"
              className="pure-button"
              onClick={clearPassword}
            >
              {t('removePassword')}
              <i className="icon-ccw button-icon-right" />
            </button>
          )}
        </div>
      </StyledSection>

      <StyledSection>
        <h5>{t('confidence')}</h5>
        {t('confidenceInfo')}

        <p onClick={handleToggleConfidence} className="clickable" data-testid="toggleConfidence">
          <i className={withConfidence ? 'icon-check' : 'icon-check-empty'}></i>{' '}
          {t('toggleConfidence')}
        </p>
      </StyledSection>

      <StyledSection>
        <h5>{t('customCards')}</h5>
        {t('customCardsInfo')}

        {!customCardConfigExpanded && (
          <StyledExpandButton
            type="button"
            className="pure-button pure-button-primary"
            onClick={() => setCustomCardConfigExpanded(true)}
          >
            <i className="icon-angle-double-down"></i>
          </StyledExpandButton>
        )}

        {customCardConfigExpanded && (
          <CardConfigEditor t={t} cardConfig={cardConfig} onSave={handleSetCardConfig} />
        )}
      </StyledSection>

      <StyledSection>
        <h5>{t('issueTrackingUrl')}</h5>
        {t('issueTrackingUrlInfo')}

        <StyledTextInput>
          <input
            data-testid="issueTrackingUrlInput"
            type="text"
            autoComplete="url"
            id="issueTrackingUrl"
            placeholder={t('issueTrackingUrlExample')}
            value={myIssueTrackingUrl}
            onChange={(e) => setMyIssueTrackingUrl(e.target.value)}
            onKeyPress={onIssueTrackingUrlKeyPress}
          />

          <button
            data-testid="setIssueTrackingUrlButton"
            className="pure-button pure-button-primary"
            onClick={() => handleSetIssueTrackingUrl(myIssueTrackingUrl)}
          >
            <i className="icon-floppy" />
          </button>
        </StyledTextInput>
      </StyledSection>

      <StyledSection>
        <h5>{t('export')}</h5>
        {t('exportInfo')}

        <p>
          <RoomExportFileDownload roomId={roomId} />
        </p>
      </StyledSection>
    </StyledArea>
  );
};

export default RoomSettings;
