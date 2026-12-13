import * as React from 'react';
import type { ChallengeSlot } from '../types';

/** State of a form's optional human-verification widget: what to render, whether it is still unanswered, and its token. */
export function useChallenge(challenge?: ChallengeSlot) {
  const [token, setToken] = React.useState('');
  const [attempt, setAttempt] = React.useState(0);
  return {
    node: challenge ? challenge({ onToken: setToken, attempt }) : null,
    missing: Boolean(challenge) && !token,
    values: challenge && token ? { turnstileToken: token } : {},
    reset: () => {
      setToken('');
      setAttempt((n) => n + 1);
    },
  };
}
