import { setup } from 'xstate';

export const playerMachine = setup({}).createMachine({
  id: 'player',
  type: 'parallel',
  states: {
    playback: {
      initial: 'stopped',
      states: {
        stopped: {
          on: { PLAY: 'playing' },
        },
        playing: {
          on: { PAUSE: 'paused', STOP: 'stopped' },
        },
        paused: {
          on: { PLAY: 'playing', STOP: 'stopped' },
        },
      },
    },
    volume: {
      initial: 'unmuted',
      states: {
        unmuted: {
          on: { MUTE: 'muted' },
        },
        muted: {
          on: { UNMUTE: 'unmuted' },
        },
      },
    },
  },
});
