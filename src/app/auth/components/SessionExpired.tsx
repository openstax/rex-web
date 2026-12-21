import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import Footer from '../../components/Footer';
import { H1 } from '../../components/Typography';
import { setHead } from '../../head/actions';
import { initialState as headInitialState } from '../../head/reducer';
import { title as headTitleSelector } from '../../head/selectors';
import { sessionExpired as sessionExpiredSelector } from '../selectors';
import './SessionExpired.css';

// replaces the whole app, so it names the page and takes focus from whatever was focused before
const SessionExpiredPage = () => {
  const dispatch = useDispatch();
  const heading = useIntl().formatMessage({ id: 'i18n:auth:session-expired:heading' });
  const title = `OpenStax - ${heading}`;
  const headTitle = useSelector(headTitleSelector);
  const mainRef = React.useRef<HTMLElement>(null);

  // route hooks keep running behind this page (eg. on back and forward) and set their pages' heads, so this
  // sets the head again whenever its title changes
  React.useEffect(() => {
    if (headTitle !== title) {
      dispatch(setHead({ ...headInitialState, title }));
    }
  }, [dispatch, headTitle, title]);

  React.useEffect(() => {
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus();
  }, []);

  return <>
    <main className='session-expired' ref={mainRef}>
      <H1 className='session-expired-heading' tabIndex={-1}>{heading}</H1>
    </main>
    <Footer />
  </>;
};

// shows that the session expired instead of the app, once it has
export const SessionExpiredGate = ({ children }: React.PropsWithChildren<{}>) => {
  const sessionExpired = useSelector(sessionExpiredSelector);

  return sessionExpired ? <SessionExpiredPage /> : <>{children}</>;
};

export default SessionExpiredGate;
