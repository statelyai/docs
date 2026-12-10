import { setup } from 'xstate';

export const orderMachine = setup({}).createMachine({
  id: 'order',
  initial: 'placed',
  states: {
    placed: {
      on: { PACK: 'packed', CANCEL: 'cancelled' },
    },
    packed: {
      on: { SHIP: 'shipped', CANCEL: 'cancelled' },
    },
    shipped: {
      on: { DELIVER: 'delivered', LOSE: 'lost' },
    },
    lost: {
      on: { RESHIP: 'packed', REFUND: 'refunded' },
    },
    delivered: { type: 'final' },
    cancelled: { type: 'final' },
    refunded: { type: 'final' },
  },
});
