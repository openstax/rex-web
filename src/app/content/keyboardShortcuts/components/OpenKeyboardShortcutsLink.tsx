import React from 'react';
import { FormattedMessage } from 'react-intl';
import { useDispatch } from 'react-redux';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import { captureOpeningElement } from '../../utils/focusManager';
import { openKeyboardShortcutsMenu } from '../actions';

// opens the KeyboardShortcutsPopup, so it's only useful on pages that render one
const OpenKeyboardShortcutsLink = () => {
  const dispatch = useDispatch();
  const trackOpenCloseKS = useAnalyticsEvent('openCloseKeyboardShortcuts');

  const openMenu = () => {
    captureOpeningElement('keyboardshortcuts');
    dispatch(openKeyboardShortcutsMenu());
    trackOpenCloseKS();
  };

  return (
    <FormattedMessage id='i18n:a11y:keyboard-shortcuts:heading'>
      {(txt) => (
        <button
          className="footer-button"
          type="button"
          onClick={openMenu}
          data-testid="shortcut-link"
        >
          {txt}
        </button>
      )}
    </FormattedMessage>
  );
};

export default OpenKeyboardShortcutsLink;
