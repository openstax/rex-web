import React from 'react';
import renderer from 'react-test-renderer';
import * as redux from 'react-redux';
import * as analytics from '../../../../helpers/analytics';
import TestContainer from '../../../../test/TestContainer';
import { openKeyboardShortcutsMenu } from '../actions';
import OpenKeyboardShortcutsLink from './OpenKeyboardShortcutsLink';

jest.mock('../../utils/focusManager');

describe('OpenKeyboardShortcutsLink', () => {

  it('opens the Keyboard Shortcuts Menu when that link is clicked', () => {
    const dispatch = jest.fn();
    const spyRedux = jest.spyOn(redux, 'useDispatch').mockImplementation(() => dispatch);

    const trackOpenCloseKS = jest.fn();
    const spyAnalytics = jest.spyOn(analytics, 'useAnalyticsEvent').mockImplementation(
      () => trackOpenCloseKS
    );

    const { root } = renderer.create(<TestContainer>
      <OpenKeyboardShortcutsLink />
    </TestContainer>);

    expect(spyRedux).toHaveBeenCalledTimes(1);

    expect(spyAnalytics).toHaveBeenCalledTimes(1);
    expect(spyAnalytics).toHaveBeenCalledWith('openCloseKeyboardShortcuts');

    const shortCutLink = root.findByProps({ 'data-testid': 'shortcut-link' });
    shortCutLink.props.onClick({ preventDefault: jest.fn() });

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(openKeyboardShortcutsMenu());

    expect(trackOpenCloseKS).toHaveBeenCalledTimes(1);
  });
});
