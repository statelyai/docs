import { setup } from 'xstate';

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
        SUCCESS: 'home',
        FAIL: 'choosing',
      },
    },
    signingUp: {
      on: {
        SUCCESS: 'onboarding',
        FAIL: 'choosing',
      },
    },
    onboarding: {
      on: { FINISH: 'home' },
    },
    home: { type: 'final' },
  },
});
