import { onEscCallbacks, useOnKey } from '../reactUtils';

const OnEsc = () => {
  useOnKey({key: 'Escape'}, null, true, () => {
    // Only the most recently enabled handler runs. It stops being on the stack when its owner
    // disables it or unmounts.
    onEscCallbacks[onEscCallbacks.length - 1]?.();
  });

  return null;
};

export default OnEsc;
