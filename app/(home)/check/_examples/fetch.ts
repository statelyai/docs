import { setup } from 'xstate';

export const fetchMachine = setup({}).createMachine({
  id: 'fetch',
  initial: 'idle',
  states: {
    idle: {
      on: { FETCH: 'loading' },
    },
    loading: {
      on: {
        RESOLVE: 'success',
        REJECT: 'failure',
        CANCEL: 'idle',
      },
    },
    failure: {
      on: { RETRY: 'loading' },
    },
    timedOut: {
      on: { RETRY: 'loading' },
    },
    success: {
      type: 'final',
    },
  },
});
