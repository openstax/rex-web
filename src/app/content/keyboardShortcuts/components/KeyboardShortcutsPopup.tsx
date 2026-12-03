import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import { useOnKey } from '../../../reactUtils';
import theme from '../../../theme';
import PopupDialog, { PopupCloseMethod } from '../../components/PopupDialog';
import { captureOpeningElement } from '../../utils/focusManager';
import { closeKeyboardShortcutsMenu, openKeyboardShortcutsMenu } from '../actions';
import * as ksSelectors from '../selectors';
import ShowKeyboardShortcuts from './ShowKeyboardShortcuts';
import './KeyboardShortcutsPopup.css';

const KeyboardShortcutsPopup = () => {
  const dispatch = useDispatch();
  const trackOpenCloseKS = useAnalyticsEvent('openCloseKeyboardShortcuts');
  const isKeyboardShortcutsOpen = useSelector(ksSelectors.isKeyboardShortcutsOpen);

  const openAndTrack = () => {
    captureOpeningElement('keyboardshortcuts');
    dispatch(openKeyboardShortcutsMenu());
    trackOpenCloseKS();
  };
  useOnKey({ key: '?', shiftKey: true }, null, !isKeyboardShortcutsOpen, openAndTrack);

  const close = React.useCallback((method: PopupCloseMethod) => {
    dispatch(closeKeyboardShortcutsMenu());
    trackOpenCloseKS(method);
  }, [trackOpenCloseKS, dispatch]);

  return isKeyboardShortcutsOpen ?
    <PopupDialog
      modalId='keyboardshortcuts'
      heading='i18n:a11y:keyboard-shortcuts:heading'
      closeLabel='i18n:a11y:keyboard-shortcuts:close'
      closeAnalyticsLabel='Click to close Keyboard Shortcuts modal'
      closeTestId='close-keyboard-shortcuts-popup'
      testId='keyboard-shortcuts-popup-wrapper'
      className='keyboard-shortcuts-popup-modal'
      zIndex={theme.zIndex.keyboardShortcutsPopup}
      initialFocus='dialog'
      onClose={close}
    >
      <ShowKeyboardShortcuts />
    </PopupDialog>
    : null;
};

export default KeyboardShortcutsPopup;
