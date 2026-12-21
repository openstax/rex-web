import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import * as authSelect from '../../../auth/selectors';
import theme from '../../../theme';
import PopupDialog, { PopupCloseMethod } from '../../components/PopupDialog';
import { closePracticeQuestions } from '../actions';
import * as pqSelectors from '../selectors';
import LoginForPracticeQuestions from './LoginForPracticeQuestions';
import ShowPracticeQuestions from './ShowPracticeQuestions';

const PracticeQuestionsPopup = () => {
  const dispatch = useDispatch();
  const trackOpenClosePQ = useAnalyticsEvent('openClosePracticeQuestions');
  const isPracticeQuestionsOpen = useSelector(pqSelectors.isPracticeQuestionsOpen);
  const user = useSelector(authSelect.user);

  const close = React.useCallback((method: PopupCloseMethod) => {
    dispatch(closePracticeQuestions());

    trackOpenClosePQ(method);
  }, [trackOpenClosePQ, dispatch]);
  const closeOnEscape = React.useCallback(() => close('esc'), [close]);

  return isPracticeQuestionsOpen ?
    <PopupDialog
      modalId='practicequestions'
      heading='i18n:practice-questions:popup:heading'
      closeLabel='i18n:practice-questions:popup:close'
      closeAnalyticsLabel='Click to close Practice Questions modal'
      closeTestId='close-practice-questions-popup'
      testId='practice-questions-popup-wrapper'
      zIndex={theme.zIndex.highlightSummaryPopup}
      onClose={close}
    >
      {(popUpRef) => user
        ? <ShowPracticeQuestions dialogRef={popUpRef} onUnhandledEscape={closeOnEscape} />
        : <LoginForPracticeQuestions />
      }
    </PopupDialog>
  : null;
};

export default PracticeQuestionsPopup;
