import { HighlightColorEnum } from '@openstax/highlighter/dist/api';
import React from 'react';
import { useIntl } from 'react-intl';
import { match, not } from '../../../fpUtils';
import { highlightStyles } from '../../constants';
import { cardPadding } from '../constants';
import ColorIndicator, { TrashButton } from './ColorIndicator';
import { HTMLDivElement, HTMLElement, HTMLInputElement } from '@openstax/types/lib.dom';
/* CSS is imported in /index.tsx */

interface SingleSelectProps {
  color?: HighlightColorEnum;
  onRemove?: (() => void) | null;
  onChange: (color: HighlightColorEnum) => void;
  multiple?: false;
}

interface MultipleSelectProps {
  selected: HighlightColorEnum[];
  onChange: (selected: string[]) => void;
  multiple: true;
}

type Props = (SingleSelectProps | MultipleSelectProps) & {
  className?: string;
  size?: 'small';
};

interface ColorButtonProps {
  name: string;
  checked: boolean;
  size: Props['size'];
  style: typeof highlightStyles[number];
  onClick: () => void;
  className?: string;
  tabIndex?: number;
}

const ColorButton = ({className, size, style, ...props}: ColorButtonProps) => {
  const color = useIntl().formatMessage({id: `i18n:highlighting:colors:${style.label}`});

  return <ColorIndicator
    style={style}
    size={size}
    title={color}
    aria-label={useIntl().formatMessage({id: 'i18n:highlighting:change-color'}, {color})}
    checked={props.checked}
    component={<label />}
    className={`color-button ${className || ''}`}
  >
    <input type='radio' aria-checked={props.checked} {...props} />
  </ColorIndicator>;
};

type NavKeys = 'Home' | 'End' | 'ArrowLeft' | 'ArrowRight' | ' ' | 'Enter';

function nextIdx(idx: number, itemCount: number, key: NavKeys) {
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return itemCount - 1;
  }
  if (key === 'ArrowLeft') {
    return (idx + itemCount - 1) % itemCount;
  }
  if (key === 'ArrowRight') {
    return (idx + 1) % itemCount;
  }
  // Just toggle
  return idx;
}

const FSWrapper = ({size, children}: {size: Props['size'], children: React.ReactNode}) => (
  <div className="color-picker-wrapper" data-size={size}>{children}</div>
);

const ColorPicker = ({className, ...props}: Props) => {
  const intl = useIntl();
  const ref = React.useRef<HTMLDivElement>(null);
  // https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/radiogroup_role#keyboard_interactions
  const handleKeyNavigation = React.useCallback(
    (event: React.KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', ' ', 'Enter'].includes(event.key)) {
        return;
      }
      const assertedRef = ref as React.MutableRefObject<HTMLDivElement>;
      const activeElement = document?.activeElement as HTMLInputElement;
      const inputs = Array.from(assertedRef.current.querySelectorAll('input'));
      const idx = inputs.indexOf(activeElement);
      const isOnGroup = idx === -1;
      // From the group itself, keys act from the checked color (or the first). Space and Enter only
      // move focus into the group, so they cannot remove the selected color.
      const fromIdx = isOnGroup ? Math.max(inputs.findIndex((input) => input.checked), 0) : idx;
      const onlyFocus = isOnGroup && (event.key === ' ' || event.key === 'Enter');
      const el = inputs[nextIdx(fromIdx, inputs.length, event.key as NavKeys)];

      event.preventDefault();
      el.focus();
      if (!onlyFocus) {
        el.click();
      }
    },
    []
  );
  const color = (props as SingleSelectProps).color;
  const focusOnSelected = React.useCallback(
    (event?: React.FocusEvent) => {
      // Shift+Tab from a radio lands on the group. Redirecting then would send focus back to the radio,
      // so Shift+Tab stops once on the group before moving on.
      if (event?.relatedTarget && ref.current?.contains(event.relatedTarget as HTMLElement)) {
        return;
      }
      if (color && document?.activeElement === ref.current) {
        ref.current?.querySelector<HTMLInputElement>(`input[name="${color}"]`)?.focus();
      }
    },
    [color]
  );
  const hasOnRemove = 'onRemove' in props && props.onRemove;

  React.useEffect(() => focusOnSelected(), [focusOnSelected]);

  return (
    <FSWrapper size={props.size}>
      <fieldset
        className={`color-picker ${className || ''}`}
        style={{'--card-padding': `${cardPadding}rem`} as React.CSSProperties}
        tabIndex={0}
        ref={ref}
        onKeyDown={handleKeyNavigation}
        onFocus={focusOnSelected}
        role='radiogroup'
        data-testid='highlight-colors-picker'
      >
        <legend>{intl.formatMessage({id: 'i18n:highlighting:color-picker:label'})}</legend>
        {highlightStyles.map((style) => <ColorButton key={style.label}
          name={style.label}
          checked={props.multiple ? props.selected.includes(style.label) : props.color === style.label}
          style={style}
          size={props.size}
          tabIndex={-1}
          onClick={() => props.multiple
            ? props.selected.includes(style.label)
              ? props.onChange(props.selected.filter(not(match(style.label))))
              : props.onChange([...props.selected, style.label])
            : props.color === style.label
              ? props.onRemove ? props.onRemove() : null
              : props.onChange(style.label)}
        />)}
      </fieldset>
      { (!hasOnRemove || props.size === 'small') ? null :
        <TrashButton
          size={props.size}
          onClick={hasOnRemove}
          data-testid='editcard-trash-icon'
        />
      }
    </FSWrapper>
  );
};

export default ColorPicker;
