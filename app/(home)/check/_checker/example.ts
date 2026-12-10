// The machine shown before anyone pastes their own. It has two real bugs
// (a dead end and an unreachable state) so the first check shows what a
// finding looks like.
export const EXAMPLE_MACHINE = `import { setup } from 'xstate';

export const checkoutMachine = setup({
  guards: {
    cardAccepted: ({ event }) => event.accepted,
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  states: {
    cart: {
      on: { CHECKOUT: 'payment' },
    },
    payment: {
      on: {
        PAY: [
          { guard: 'cardAccepted', target: 'confirmed' },
          { target: 'declined' },
        ],
        BACK: 'cart',
      },
    },
    declined: {
      // Bug: no way to retry or go back.
    },
    review: {
      // Bug: nothing ever moves here.
      on: { CONFIRM: 'confirmed' },
    },
    confirmed: {
      type: 'final',
    },
  },
});
`;
