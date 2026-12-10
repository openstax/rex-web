import { CardView, chooseCardView } from './cardView';

describe('chooseCardView', () => {
  const state = {
    isActive: true,
    hasNote: false,
    hasStyle: true,
    editing: false,
    authenticated: true,
    shouldFocusCard: false,
    hasUnsavedNote: false,
  };

  const cases: Array<[string, Partial<typeof state>, CardView]> = [
    ['shows the note for a highlight with a note', { hasNote: true }, 'note'],
    ['shows the note when the highlight is not focused', { hasNote: true, isActive: false }, 'note'],
    ['shows the note to a logged out user', { hasNote: true, authenticated: false }, 'note'],
    ['shows the editor while the note is being edited', { hasNote: true, editing: true }, 'editor'],
    ['shows nothing when the note is being edited but the highlight is not focused', {
      hasNote: true, editing: true, isActive: false,
    }, 'none'],
    ['shows the login box when a logged out user is editing a note', {
      hasNote: true, editing: true, authenticated: false,
    }, 'login'],
    ['edits, rather than displays, a note with an unknown colour', { hasNote: true, hasStyle: false }, 'editor'],
    ['shows nothing for a note with an unknown colour that is not focused', {
      hasNote: true, hasStyle: false, isActive: false,
    }, 'none'],
    ['shows nothing for a highlight without a note that is not focused', { isActive: false }, 'none'],
    ['shows nothing for a highlight without a note that is not focused, even if editing', {
      isActive: false, editing: true,
    }, 'none'],
    ['shows the login box to a logged out user', { authenticated: false }, 'login'],
    ['shows the login box to a logged out user even if the card was asked to take focus', {
      authenticated: false, shouldFocusCard: true,
    }, 'login'],
    ['shows the create prompt to a logged in user', {}, 'createPrompt'],
    ['shows the create prompt while editing a highlight that has no note', { editing: true }, 'createPrompt'],
    ['shows the editor once the card is asked to take focus', { shouldFocusCard: true }, 'editor'],
    ['keeps the editor open while there is an unsaved note', { hasUnsavedNote: true }, 'editor'],
    ['shows nothing for an unsaved note when the highlight is not focused', {
      hasUnsavedNote: true, isActive: false,
    }, 'none'],
    ['shows the login box to a logged out user even with an unsaved note', {
      hasUnsavedNote: true, authenticated: false,
    }, 'login'],
  ];

  cases.forEach(([name, overrides, expected]) => {
    it(name, () => {
      expect(chooseCardView({ ...state, ...overrides })).toBe(expected);
    });
  });
});
