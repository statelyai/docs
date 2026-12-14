import { assign, setup } from 'xstate';

export const loginMachine = setup({
  types: {
    context: {} as { attempts: number },
  },
  guards: {
    tooManyAttempts: ({ context }) => context.attempts >= 2,
  },
}).createMachine({
  id: 'login',
  initial: 'signedOut',
  context: { attempts: 0 },
  states: {
    signedOut: {
      on: { SUBMIT: 'verifying' },
    },
    verifying: {
      on: {
        SUCCESS: 'signedIn',
        FAILURE: [
          { guard: 'tooManyAttempts', target: 'locked' },
          {
            target: 'signedOut',
            actions: assign({ attempts: ({ context }) => context.attempts + 1 }),
          },
        ],
      },
    },
    locked: {},
    signedIn: {
      on: { SIGN_OUT: 'signedOut' },
    },
  },
});
