import type {FocusEvent} from 'react';

import {StyledCCTableCell, StyledCCTableRow, StyledColorBadge} from './_styled';

/**
 * A card config item as it is edited in the editor. Has a (client-side) id for the "key" prop.
 * "value" is a string as soon as the user edited it (the server parses it into a number)
 */
export interface EditableCardConfigItem {
  id: string;
  label: string;
  value: number | string;
  color: string;
}

interface CardConfigEditorItemProps {
  item: EditableCardConfigItem;
  isLast: boolean;
  isFirst: boolean;
  onChange: (changedItem: EditableCardConfigItem) => void;
  onUp: () => void;
  onDown: () => void;
  onDelete: () => void;
}

/**
 * one item in the editor. consists of three input fields for label,value,color as well as "move" and "delete" buttons
 */
const CardConfigEditorItem = ({
  item,
  isLast,
  isFirst,
  onChange,
  onUp,
  onDown,
  onDelete
}: CardConfigEditorItemProps) => {
  return (
    <StyledCCTableRow>
      <StyledCCTableCell>
        <input
          type="text"
          defaultValue={item.label}
          onBlur={onValueChange.bind(undefined, 'label')}
        />
      </StyledCCTableCell>
      <StyledCCTableCell>
        <input
          type="number"
          step="0.5"
          defaultValue={item.value}
          onBlur={onValueChange.bind(undefined, 'value')}
        />
      </StyledCCTableCell>
      <StyledCCTableCell style={{width: 'auto'}}>
        <StyledColorBadge $color={item.color} />
        <input
          type="text"
          defaultValue={item.color}
          onBlur={onValueChange.bind(undefined, 'color')}
        />
      </StyledCCTableCell>
      <StyledCCTableCell>
        <button
          type="button"
          className="pure-button"
          onClick={onUp}
          style={{visibility: isFirst ? 'hidden' : 'visible'}}
        >
          <i className="icon-up-dir"></i>
        </button>
        <button
          type="button"
          className="pure-button"
          onClick={onDown}
          style={{visibility: isLast ? 'hidden' : 'visible'}}
        >
          <i className="icon-down-dir"></i>
        </button>
        <button type="button" className="pure-button" onClick={onDelete}>
          <i className="icon-trash"></i>
        </button>
      </StyledCCTableCell>
    </StyledCCTableRow>
  );

  function onValueChange(propName: 'label' | 'value' | 'color', e: FocusEvent<HTMLInputElement>) {
    const changedItem = {...item};
    changedItem[propName] = e.target.value;
    onChange(changedItem);
  }
};

export default CardConfigEditorItem;
