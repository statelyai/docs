import { setup } from 'xstate';

export const uploadMachine = setup({}).createMachine({
  id: 'upload',
  initial: 'idle',
  states: {
    idle: {
      on: { SUBMIT: 'uploading' },
    },
    uploading: {
      on: {
        SUCCESS: 'done',
        FAIL: 'failed',
        PAUSE: 'paused',
        CANCEL: 'cancelled',
      },
    },
    paused: {
      on: {
        RESUME: 'uploading',
        CANCEL: 'cancelled',
      },
    },
    failed: {
      on: {
        RETRY: 'uploading',
        CANCEL: 'cancelled',
      },
    },
    done: { type: 'final' },
    cancelled: { type: 'final' },
  },
});
