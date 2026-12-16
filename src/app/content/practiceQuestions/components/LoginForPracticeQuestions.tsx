import React from 'react';
import { useSelector } from 'react-redux';
import * as authSelect from '../../../auth/selectors';
import htmlMessage from '../../../components/htmlMessage';
import { PopupBody } from '../../styles/PopupStyles';
import './LoginForPracticeQuestions.css';

const LoginText = htmlMessage('i18n:practice-questions:popup:login-text', (props) =>
  <div className='practice-questions-login-text' {...props} />
);

const LoginForPracticeQuestions = () => {
  const loginLink = useSelector(authSelect.loginLink);

  return <PopupBody data-testid='practice-questions-login'>
    <LoginText values={{ loginLink }} />
  </PopupBody>;
};

export default LoginForPracticeQuestions;
