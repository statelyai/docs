import { Statechart } from '../Statechart';
import { checkoutAfterMachine } from '../machines';
import { Pane } from '../shared';

const diffTitle = 'Checkout statechart after the pull request';
const diffDescription =
  'The checkout statechart after the pull request. States: idle (initial), cart, address, payment, declined, confirmed (final), refund (unreachable: no transition leads to it). Transitions: idle on ADD_ITEM to cart; cart on CHECKOUT to address; cart on EMPTY to idle; address on SUBMIT to payment; payment on PAID to confirmed; payment on FAIL to declined; declined on RETRY to payment (added in the pull request); declined on CANCEL to cart. Removed in the pull request: declined on REFUND to refund.';

export function DiffVsGraph() {
  return (
    <div
      id="problem"
      className="mt-8 grid scroll-mt-16 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)]"
    >
      <div className="rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)] p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-[var(--sp-fg)]">
          Compare behavior before and after
        </h3>
        <dl className="mt-4 divide-y divide-[var(--sp-border)] text-sm leading-relaxed text-[var(--sp-muted)]">
          <div className="pb-4">
            <dt className="font-semibold text-[var(--sp-fg)]">Before</dt>
            <dd className="mt-1">
              From <code className="sp-mono">declined</code>, the{' '}
              <code className="sp-mono">REFUND</code> event led to{' '}
              <code className="sp-mono">refund</code>.
            </dd>
          </div>
          <div className="pt-4">
            <dt className="font-semibold text-[var(--sp-fg)]">After</dt>
            <dd className="mt-1">
              From <code className="sp-mono">declined</code>, the new{' '}
              <code className="sp-mono">RETRY</code> event leads back to{' '}
              <code className="sp-mono">payment</code>. The{' '}
              <code className="sp-mono">refund</code> state has no incoming
              transition.
            </dd>
          </div>
        </dl>
      </div>

      <Pane title="After the change" grid className="min-w-0 flex flex-col">
        <div
          data-machine-slot="diff-graph"
          className="flex flex-1 items-center justify-center p-4"
        >
          <Statechart
            machine={checkoutAfterMachine.wide}
            label={diffTitle}
            description={diffDescription}
            className="hidden sm:block w-full h-auto"
          />
          <Statechart
            machine={checkoutAfterMachine.tall}
            label={diffTitle}
            description={diffDescription}
            className="sm:hidden w-full h-auto max-w-[22rem]"
          />
        </div>
        <p className="border-t border-[var(--sp-border)] bg-[var(--sp-canvas)] px-4 py-3 text-sm text-[var(--sp-muted)]">
          The dashed <code className="sp-mono">REFUND</code> arrow marks the
          removed transition. The <code className="sp-mono">refund</code> state
          is unreachable.
        </p>
      </Pane>
    </div>
  );
}
