export type EditCardView = 'login' | 'createPrompt' | 'editor';
export type CardView = 'none' | 'note' | EditCardView;

interface CardViewState {
  isActive: boolean;
  hasNote: boolean;
  hasStyle: boolean;
  editing: boolean;
  authenticated: boolean;
  shouldFocusCard: boolean;
}

/**
 * Chooses what a highlight shows: nothing, its note, the login box, the "create highlight"
 * prompt, or the note editor.
 */
export function chooseCardView(state: CardViewState): CardView {
  if (!state.editing && state.hasStyle && state.hasNote) {
    return 'note';
  }
  if (!state.isActive) {
    return 'none';
  }
  if (!state.authenticated) {
    return 'login';
  }
  return state.shouldFocusCard || state.hasNote ? 'editor' : 'createPrompt';
}
