'use client';
import { type ReactNode, useState } from 'react';
import { EmbedFrame, useSiteTheme } from '../EmbedFrame';
import { vizUrl } from '../lib';
import { Section, SectionHeading } from '../shared';

// Valid XState: the editor parses it as code. refund has no way in.
const checkoutSource = `import { createMachine } from 'xstate';

export const machine = createMachine({
  id: 'checkout',
  initial: 'idle',
  states: {
    idle: { on: { ADD_ITEM: 'cart' } },
    cart: { on: { CHECKOUT: 'address', EMPTY: 'idle' } },
    address: { on: { SUBMIT: 'payment' } },
    payment: { on: { PAID: 'confirmed', FAIL: 'declined' } },
    declined: { on: { RETRY: 'payment', CANCEL: 'cart' } },
    confirmed: { type: 'final' },
    refund: {},
  },
});
`;

export function LiveDemo({ comparison }: { comparison: ReactNode }) {
  const theme = useSiteTheme();
  const [live, setLive] = useState(false);
  return (
    <Section id="live" event="OPEN_EDITOR" color="green">
      <SectionHeading
        title="Can a customer still get a refund?"
        lede="This pull request removes the last route to a refund. Compare the two versions, then step through the checkout model after the change."
      />
      {comparison}
      <div className="mt-4 overflow-hidden rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div className="max-w-[38rem]">
            <h3 className="text-lg font-semibold text-[var(--sp-fg)]">
              Simulate a failed payment
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--sp-muted)]">
              In the editor, send <code className="sp-mono">ADD_ITEM</code>,{' '}
              <code className="sp-mono">CHECKOUT</code>,{' '}
              <code className="sp-mono">SUBMIT</code>, and{' '}
              <code className="sp-mono">FAIL</code> one at a time. Then try{' '}
              <code className="sp-mono">RETRY</code> or{' '}
              <code className="sp-mono">CANCEL</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLive(true)}
            disabled={live}
            className="sp-btn sp-btn-primary disabled:opacity-50"
          >
            {live ? 'Checkout editor opened' : 'Open checkout simulator'}
          </button>
        </div>
        {live && (
          <div className="h-[640px] border-t border-[var(--sp-border)] sp-grid" style={{ colorScheme: theme }}>
            <EmbedFrame src={vizUrl(checkoutSource, theme)} title="Stately editor, viewing the checkout machine" />
          </div>
        )}
      </div>
    </Section>
  );
}
