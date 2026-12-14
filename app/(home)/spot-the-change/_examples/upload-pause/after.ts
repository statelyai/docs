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
        PAUSE: 'paused',
        SUCCESS: 'done',
        FAIL: 'failed',
        CANCEL: 'cancelled',
      },
    },
    failed: {
      on: {
        RETRY: 'uploading',
        CANCEL: 'cancelled',
      },
    },
    paused: {
      on: {
        CANCEL: 'cancelled',
        RESUME: 'uploading',
      },
    },
    done: { type: 'final' },
    cancelled: { type: 'final' },
  },
});
