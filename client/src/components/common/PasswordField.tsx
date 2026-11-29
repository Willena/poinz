import {useState} from 'react';
import type {ChangeEventHandler, InputHTMLAttributes, KeyboardEventHandler} from 'react';

import {StyledPasswordFieldWrapper, StyledPasswordInput} from './_styled';

interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'onKeyPress'> {
  pw?: string;
  placeholder?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onKeyPress: KeyboardEventHandler<HTMLInputElement>;
  'data-testid'?: string;
  isNewPassword?: boolean; // default is false -> autocomplete is on
}

const PasswordField = (props: PasswordFieldProps) => {
  const {pw, placeholder, isNewPassword, onChange, onKeyPress, ...restProps} = props;
  const [isPwReadable, setIsPwReadable] = useState(false);

  return (
    <StyledPasswordFieldWrapper>
      <StyledPasswordInput
        {...restProps}
        data-testid={props['data-testid']}
        type={isPwReadable ? 'text' : 'password'}
        placeholder={placeholder}
        onChange={onChange}
        value={pw}
        onKeyPress={onKeyPress}
        autoComplete={isNewPassword ? 'new-password' : 'current-password'}
      />

      <div className="clickable" onClick={() => setIsPwReadable(!isPwReadable)}>
        <i className={isPwReadable ? 'icon-eye-off' : 'icon-eye'} />
      </div>
    </StyledPasswordFieldWrapper>
  );
};

export default PasswordField;
