import React from 'react';
import { FormattedMessage } from 'react-intl';
import Button from '../../../../components/Button';

interface ActionButtonProps {
  onClick: (e: React.FormEvent) => void;
}

export function SaveButton({ onClick }: ActionButtonProps) {
  return (
    <FormattedMessage id='i18n:highlighting:button:save'>
      {msg => (
        <Button
          data-testid='save'
          data-analytics-label='save'
          size='small'
          variant='primary'
          onClick={onClick}
        >
          {msg}
        </Button>
      )}
    </FormattedMessage>
  );
}

export function CancelButton({ onClick }: ActionButtonProps) {
  return (
    <FormattedMessage id='i18n:highlighting:button:cancel'>
      {msg => (
        <Button
          size='small'
          data-analytics-label='cancel'
          data-testid='cancel'
          onClick={onClick}
        >
          {msg}
        </Button>
      )}
    </FormattedMessage>
  );
}
