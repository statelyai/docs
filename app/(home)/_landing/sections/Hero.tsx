// Hero: copy on the editor's dot grid; the example checkout machine, drawn in
// the editor's styling and simulated on a loop, to the right; an editor-style
// status bar closes it.
import Link from 'next/link';
import { HeroMachine } from '../HeroMachine';
import { InitialMarker } from '../shared';

const heroTitle = 'Statechart of an example checkout flow';
const heroDescription =
  'Example checkout statechart, simulated on a loop: an order is added, checked out, submitted, declined, cancelled, and then paid. States: idle (initial), cart, address, payment, declined, confirmed (final), refund (unreachable). Transitions: idle on ADD_ITEM to cart; cart on CHECKOUT to address; cart on EMPTY to idle; address on SUBMIT to payment; payment on PAID to confirmed; payment on FAIL to declined; declined on RETRY to payment; declined on CANCEL to cart.';

export function Hero() {
  return (
    <section className="relative sp-grid border-b border-[var(--sp-border)] overflow-hidden">
      {/* copy layer */}
      <div className="relative z-20 mx-auto max-w-6xl px-6 sm:px-10 pt-16 lg:pt-28 pb-10 lg:pb-28">
        <div className="max-w-[40rem] lg:max-w-[36rem] xl:max-w-[40rem]">
          <h1 className="relative text-[2.75rem] sm:text-[3.5rem] lg:text-[3.25rem] xl:text-[3.5rem] leading-[1.04] font-semibold tracking-tight text-[var(--sp-fg)]">
            <InitialMarker className="absolute right-[calc(100%+4px)] top-0 hidden sm:block" />
            Understand how your app behaves
          </h1>
          <p className="mt-7 text-lg leading-relaxed text-[var(--sp-muted)] max-w-[32rem]">
            Stately turns app behavior into diagrams you can explore and share.
            Map flows from your code, simulate what can happen, and review what
            changed in a pull request.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="https://editor.stately.ai/?source=landing-page"
              className="plausible-event-name=Editor+CTA sp-btn sp-btn-primary"
            >
              Open the editor
            </Link>
            <a href="#live" className="sp-btn sp-btn-outline">
              See how it works
            </a>
          </div>
        </div>
      </div>

      {/* graph layer (stacks under the copy below lg) and the status bar */}
      <HeroMachine label={heroTitle} description={heroDescription} />
    </section>
  );
}
