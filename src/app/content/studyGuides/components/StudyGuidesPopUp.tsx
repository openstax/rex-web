import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import theme from '../../../theme';
import PopupDialog, { PopupCloseMethod } from '../../components/PopupDialog';
import { closeStudyGuides } from '../actions';
import { studyGuidesOpen } from '../selectors';
import ShowStudyGuides from './ShowStudyGuides';

const StudyguidesPopUp = () => {
  const dispatch = useDispatch();
  const trackClose = useAnalyticsEvent('closeStudyGuides');
  const isStudyGuidesOpen = useSelector(studyGuidesOpen) || false;

  const close = React.useCallback((method: PopupCloseMethod) => {
    dispatch(closeStudyGuides());
    trackClose(method);
  }, [dispatch, trackClose]);

  return isStudyGuidesOpen ?
    <PopupDialog
      modalId='studyguides'
      heading='i18n:toolbar:studyguides:popup:heading'
      closeLabel='i18n:toolbar:studyguides:popup:close-button:aria-label'
      closeAnalyticsLabel='Close Study Guides'
      closeTestId='close-studyguides-popup'
      testId='studyguides-popup-wrapper'
      zIndex={theme.zIndex.highlightSummaryPopup}
      onClose={close}
    >
      {(popUpRef) => <ShowStudyGuides topElRef={popUpRef} />}
    </PopupDialog>
    : null;
};

export default StudyguidesPopUp;
