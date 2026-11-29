import type {ChangeEvent, InputHTMLAttributes, KeyboardEvent} from 'react';

interface ValidatedInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onKeyPress'> {
  fieldValue: string;
  setFieldValue: (newValue: string) => void;
  onEnter?: () => void;
  allLowercase?: boolean; // if true, entered characters get "lowercased" before pattern checking
  regexPattern: string | RegExp;
}

const ValidatedInput = (props: ValidatedInputProps) => {
  const {fieldValue, setFieldValue, onEnter, regexPattern, allLowercase, ...restProps} = props;
  const pattern = typeof regexPattern === 'string' ? new RegExp(regexPattern) : regexPattern;

  return (
    <input {...restProps} value={fieldValue} onChange={onChange} onKeyPress={onInputKeyPress} />
  );

  function onInputKeyPress(e: KeyboardEvent<HTMLInputElement>) {
    if (!onEnter) {
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter();
    }
  }

  function onChange(ev: ChangeEvent<HTMLInputElement>) {
    const val = allLowercase ? ev.target.value.toLowerCase() : ev.target.value;
    if (pattern.test(val)) {
      setFieldValue(val);
    }
  }
};

export default ValidatedInput;
