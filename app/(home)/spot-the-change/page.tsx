import { pageMetadata } from '@/lib/seo';
import { Footer } from '@/components/Footer';
import { SpotExamples } from './_spot/Spot';

const title = 'Can you spot the behavior change?';
const description =
  'Someone asked for one change. Did anything else change? Read the diff, make your call, then walk both machines side by side to see what Stately found.';

export const metadata = pageMetadata({
  title,
  description,
  path: '/spot-the-change',
});

const labels = [
  {
    name: 'Requested',
    text: 'Behavior that differs between the code before the change and the change that was asked for.',
  },
  {
    name: 'Unexpected',
    text: 'Behavior that differs between the change that was asked for and the change that was made. This is what a reviewer needs to see.',
  },
  {
    name: 'Unknown',
    text: 'A helper, guard or unsupported construct kept Stately from reaching a conclusion. It says so instead of guessing.',
  },
];

export default function SpotTheChangePage() {
  return (
    <>
      <main className="sp min-h-screen">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
          <header className="mb-8 max-w-3xl">
            <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">
              Can you spot the behavior change?
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[var(--sp-muted)]">
              A diff shows what changed in the code. Stately compares it with
              what was asked for, so you can see what changed in the app&apos;s
              behavior that nobody requested.
            </p>
          </header>

          <SpotExamples />

          <section
            aria-labelledby="how-it-works"
            className="mt-16 grid gap-10 md:grid-cols-2"
          >
            <div>
              <h2
                id="how-it-works"
                className="text-[20px] font-semibold tracking-tight"
              >
                How it works
              </h2>
              <p className="mt-4 text-[14px] leading-6 text-[var(--sp-muted)]">
                Each example has three versions of one XState machine: before
                the change, the change that was asked for, and the change that
                was made. Stately reads each machine from its code, then sends
                the same events to two machines at a time and stops at the first
                step where they differ. It searches up to six events deep, so
                short paths are covered and longer ones may not be.
              </p>
              <p className="mt-3 text-[14px] leading-6 text-[var(--sp-muted)]">
                Results describe the machines, not the whole app. Actions and
                services don&apos;t run, and no application test ran for these
                examples. Copy the test case to confirm a finding in your own
                test suite.
              </p>
            </div>
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight">
                What the labels mean
              </h2>
              <dl className="mt-4 flex flex-col gap-4">
                {labels.map((label) => (
                  <div key={label.name}>
                    <dt className="text-[15px] font-semibold">{label.name}</dt>
                    <dd className="mt-1 text-[14px] leading-6 text-[var(--sp-muted)]">
                      {label.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mt-12 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
              <h3 className="text-[15px] font-semibold">
                Review your own pull requests
              </h3>
              <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
                The StatelyAI GitHub App comments on pull requests that change
                your XState machines, with before and after diagrams of each
                behavior change.
              </p>
              <a
                href="https://github.com/apps/statelyai"
                target="_blank"
                rel="noopener noreferrer"
                className="sp-btn sp-btn-primary plausible-event-name=Spot+GitHub+App+CTA mt-4 self-start"
              >
                Install the GitHub App
              </a>
            </div>
            <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
              <h3 className="text-[15px] font-semibold">
                Compare versions in the editor
              </h3>
              <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
                Sign in to compare two versions of your own machines, step them
                side by side and simulate every path.
              </p>
              <a
                href="https://editor.stately.ai"
                className="sp-btn sp-btn-outline plausible-event-name=Spot+Editor+CTA mt-4 self-start"
              >
                Open the editor
              </a>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
