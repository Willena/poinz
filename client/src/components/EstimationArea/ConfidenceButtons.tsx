import {useContext} from 'react';

import {L10nContext} from '../../services/l10n';

import {StyledToggleButton, StyledToggleButtonGroup} from '../common/_styled';

interface ConfidenceButtonsProps {
  onConfidenceChange: (confidence: number) => void;
  selectedConfidence: number;
}

const ConfidenceButtons = ({onConfidenceChange, selectedConfidence}: ConfidenceButtonsProps) => {
  const {t} = useContext(L10nContext);
  return (
    <StyledToggleButtonGroup
      className="pure-button-group"
      role="group"
      data-testid="confidenceButtons"
    >
      <ConfButton
        label={t('confidenceUnsure')}
        title={t('confidenceUnsureTitle')}
        onClick={() => onConfidenceChange(-1)}
        active={selectedConfidence < 0}
      />
      <ConfButton
        label={t('confidenceDefault')}
        title={t('confidenceDefaultTitle')}
        onClick={() => onConfidenceChange(0)}
        active={!selectedConfidence}
      />
      <ConfButton
        label={t('confidenceVerySure')}
        title={t('confidenceVerySureTitle')}
        onClick={() => onConfidenceChange(1)}
        active={selectedConfidence > 0}
      />
    </StyledToggleButtonGroup>
  );
};
interface ConfButtonProps {
  label: string;
  title: string;
  onClick: () => void;
  active: boolean;
}

const ConfButton = ({label, title, onClick, active}: ConfButtonProps) => (
  <StyledToggleButton
    className="pure-button"
    type="button"
    onClick={onClick}
    $active={active}
    title={title}
  >
    {label}
  </StyledToggleButton>
);

export default ConfidenceButtons;
