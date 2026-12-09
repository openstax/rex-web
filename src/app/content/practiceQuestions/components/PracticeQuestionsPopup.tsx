import React from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import * as authSelect from '../../../auth/selectors';
import theme from '../../../theme';
import { assertWindow } from '../../../utils';
import PopupDialog, { PopupCloseMethod } from '../../components/PopupDialog';
import { closePracticeQuestions } from '../actions';
import * as pqSelectors from '../selectors';
import LoginForPracticeQuestions from './LoginForPracticeQuestions';
import ShowPracticeQuestions from './ShowPracticeQuestions';

const PracticeQuestionsPopup = () => {
  const dispatch = useDispatch();
  const trackOpenClosePQ = useAnalyticsEvent('openClosePracticeQuestions');
  const isPracticeQuestionsOpen = useSelector(pqSelectors.isPracticeQuestionsOpen);
  const currentQuestionIndex = useSelector(pqSelectors.currentQuestionIndex);
  const user = useSelector(authSelect.user);
  const intl = useIntl();

  const close = React.useCallback((method: PopupCloseMethod) => {
    if (currentQuestionIndex !== null) {
      const message = intl.formatMessage({ id: 'i18n:practice-questions:popup:warning-before-close' });
      if (!assertWindow().confirm(message)) { return; }
    }

    dispatch(closePracticeQuestions());

    trackOpenClosePQ(method);
  }, [currentQuestionIndex, trackOpenClosePQ, intl, dispatch]);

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
      {user ? <ShowPracticeQuestions /> : <LoginForPracticeQuestions />}
    </PopupDialog>
  : null;
};

export default PracticeQuestionsPopup;
