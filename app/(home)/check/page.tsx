import { pageMetadata, SITE_URL } from '@/lib/seo';
import { Footer } from '@/components/Footer';
import { CheckExamples } from './_checker/Checker';

const title = 'XState checker examples';
const description =
  'XState machines checked by Stately for dead ends, unreachable states and whether they can finish. See each diagram, simulate it, and follow the shortest run to each bug.';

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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="sp min-h-screen">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
          <header className="mb-8 max-w-3xl">
            <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">
              What Stately's checker finds
            </h1>
            <p className="mt-3 text-[17px] leading-relaxed text-[var(--sp-muted)]">
              Stately explores every state a machine can reach and finds dead
              ends and states that can never be entered. Here are real-world
              machines it checked, bugs included.
            </p>
          </header>

          <CheckExamples />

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
                Stately reads the machine from the code without running it, then
                explores every configuration it can reach. Each event can happen
                in any state, and each guard can pass or fail every time it is
                evaluated, so a passing check covers every combination. Actions
                and inline code are not run, so results describe the machine
                rather than the whole app.
              </p>
              <p className="mt-3 text-[14px] leading-6 text-[var(--sp-muted)]">
                To check your own machines, sign in to the{' '}
                <a
                  href="https://editor.stately.ai"
                  className="font-medium text-[var(--sp-primary)] hover:underline"
                >
                  editor
                </a>{' '}
                or connect the Stately MCP server to your coding agent.
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
