import { pageMetadata, SITE_URL } from '@/lib/seo';
import { Footer } from '@/components/Footer';
import { Checker } from './_checker/Checker';
import { STASH_SHARE_HASH_SCRIPT } from './_checker/source';

const title = 'XState visualizer and checker';
const description =
  'Paste an XState machine or a GitHub link. See it as a diagram, simulate it, and check it for dead ends and unreachable states. No sign-up.';

export const metadata = pageMetadata({ title, description, path: '/check' });

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Stately XState checker',
  url: `${SITE_URL}/check`,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Web',
  description,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

const checks = [
  {
    name: 'No state gets stuck',
    text: 'Finds states the machine can enter but never leave, other than final states, and shows the shortest run that gets there.',
  },
  {
    name: 'Every state can be reached',
    text: 'Lists states that no sequence of events can enter from the initial state.',
  },
  {
    name: 'A final state can be reached',
    text: 'For machines with final states, confirms that at least one run finishes.',
  },
];

export default function CheckPage() {
  return (
    <>
      {/* Inline, so it runs while the HTML parses, before analytics load. */}
      <script dangerouslySetInnerHTML={{ __html: STASH_SHARE_HASH_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="sp min-h-screen">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
          <header className="mb-8 max-w-3xl">
            <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">
              Check your XState machine
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[var(--sp-muted)]">
              Paste a machine or link a file on GitHub. Stately draws it, lets
              you simulate it, and explores every reachable state to find dead
              ends and states that can never be entered.
            </p>
          </header>

          <Checker />

          <section
            aria-labelledby="what-is-checked"
            className="mt-16 grid gap-10 md:grid-cols-2"
          >
            <div>
              <h2
                id="what-is-checked"
                className="text-[20px] font-semibold tracking-tight"
              >
                What gets checked
              </h2>
              <dl className="mt-4 flex flex-col gap-4">
                {checks.map((check) => (
                  <div key={check.name}>
                    <dt className="text-[15px] font-semibold">{check.name}</dt>
                    <dd className="mt-1 text-[14px] leading-6 text-[var(--sp-muted)]">
                      {check.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight">
                How it works
              </h2>
              <p className="mt-4 text-[14px] leading-6 text-[var(--sp-muted)]">
                Stately reads the machine from your code without running it,
                then explores every configuration it can reach. Each event can
                happen in any state, and each guard can pass or fail every time
                it is evaluated, so a passing check covers every combination.
                Actions and inline code are not run, so results describe the
                machine rather than your whole app.
              </p>
              <p className="mt-3 text-[14px] leading-6 text-[var(--sp-muted)]">
                Your code is sent to Stately to be checked and is not stored.
                Share links keep the code in the link itself. Files over 64 KB,
                and machines with more than 299 states, are better checked in
                the{' '}
                <a
                  href="https://editor.stately.ai"
                  className="font-medium text-[var(--sp-primary)] hover:underline"
                >
                  editor
                </a>
                .
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
