import { setup } from 'xstate';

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
    declined: {},
    review: {
      on: { CONFIRM: 'confirmed' },
    },
    confirmed: {
      type: 'final',
    },
  },
});
