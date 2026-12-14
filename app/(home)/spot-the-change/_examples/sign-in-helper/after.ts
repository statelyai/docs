import { setup } from 'xstate';

// Shared by every sign-in method: where to go once it succeeds.
function completeAuth(flow: 'signIn' | 'signUp') {
  return { target: flow === 'signUp' ? 'onboarding' : 'home' };
}

export const authMachine = setup({}).createMachine({
  id: 'auth',
  initial: 'choosing',
  states: {
    choosing: {
      on: {
        SIGN_IN: 'signingIn',
        SIGN_UP: 'signingUp',
      },
    },
    signingIn: {
      on: {
        SUCCESS: completeAuth('signIn'),
        FAIL: 'choosing',
      },
    },
    signingUp: {
      on: {
        SUCCESS: completeAuth('signUp'),
        FAIL: 'choosing',
      },
    },
    onboarding: {
      on: { FINISH: 'home' },
    },
    home: { type: 'final' },
  },
});
