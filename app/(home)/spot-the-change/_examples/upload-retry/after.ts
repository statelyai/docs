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
        CANCEL: 'cancelled',
      },
    },
    failed: {
      on: {
        RETRY: 'retrying',
        CANCEL: 'cancelled',
      },
    },
    retrying: {
      // Wait before trying the upload again.
      after: { 2000: 'uploading' },
    },
    done: { type: 'final' },
    cancelled: { type: 'final' },
  },
});
