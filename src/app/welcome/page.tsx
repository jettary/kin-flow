import type { Metadata } from 'next';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { DemoEntry } from '@/components/demo-entry';
import { FacebookLogo } from '@/components/facebook-logo';
import { demoEnabled, facebookEnabled } from '@/server/auth';
import { InAppBrowserNote } from './in-app-browser-note';
import shared from './light-home.webp';
import mine from './light-home-mine.webp';
import combined from './light-home-all.webp';
import activity from './light-activity.webp';
import insights from './dark-insights.webp';
import groceries from './budget-groceries.webp';
import restaurants from './budget-restaurants.webp';
import currency from './currency.webp';
import './landing.css';

const title = 'KinFlow · A free budget app for couples and families';
const description =
  'Share the household budget and keep your own spending private. Free, no bank login, works offline.';
export const metadata: Metadata = {
  ...(process.env.APP_URL && { metadataBase: new URL(process.env.APP_URL) }),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: { title, description, url: '/', siteName: 'KinFlow', type: 'website' },
};

const scopes: { id: string; label: string; image: StaticImageData; note: string; alt: string }[] = [
  {
    id: 'shared',
    label: 'Shared',
    image: shared,
    note: 'Alex and Sam both see this.',
    alt: 'KinFlow home screen, Shared tab: 5,604.23 EUR available, 2,297.52 EUR spent this month.',
  },
  {
    id: 'mine',
    label: 'Mine',
    image: mine,
    note: 'Only Alex sees this.',
    alt: 'KinFlow home screen, Mine tab: 5,972.68 EUR available, 173.40 EUR spent this month.',
  },
  {
    id: 'both',
    label: 'Shared + mine',
    image: combined,
    note: 'Alex’s whole picture. Still only for Alex.',
    alt: 'KinFlow home screen, Shared + mine tab: 11,576.91 EUR available, 2,470.92 EUR spent this month.',
  },
];

const ledger: { who: 'both' | 'alex' | 'sam'; name: string; note: string; amount: string }[] = [
  { who: 'both', name: 'Groceries', note: 'Bread, cheese, oranges', amount: '18.70' },
  { who: 'alex', name: 'Gifts', note: 'Ring for Sam. Shh.', amount: '120.00' },
  { who: 'both', name: 'Travel', note: 'Weekend cabin', amount: '210.00' },
  { who: 'sam', name: 'Climbing', note: 'Climbing gym', amount: '29.00' },
  { who: 'both', name: 'Groceries', note: 'Farmers’ market', amount: '32.60' },
  { who: 'alex', name: 'Coffee', note: 'Flat white, pastry', amount: '8.40' },
];
const visibility = { both: 'Both', alex: 'Only Alex', sam: 'Only Sam' };

const questions = [
  [
    'What does it cost?',
    'Nothing. There is no paid plan, there are no ads, and your data isn’t sold. KinFlow is made by one independent developer.',
  ],
  [
    'Do I have to connect my bank?',
    'No, and you can’t. There is no bank connection at all. You enter your balances and what you spend, so KinFlow never asks for a bank password.',
  ],
  [
    'What exactly can my partner see?',
    'Shared accounts, categories, budgets and transactions. Your private ones are visible only to you. If you move money between a private and a shared account, your partner sees that a transfer happened, but not the amount or details. The shared balance does change for both of you, so they may be able to work the amount out.',
  ],
  [
    'What if my partner isn’t into budgeting?',
    'Start on your own. Everything works for one person, and you can send an invitation whenever they’re curious.',
  ],
  [
    'Is there an app to download?',
    'KinFlow runs in your browser, so there’s nothing to get from an app store. Add it to your home screen and it opens like any other app, even without a connection.',
  ],
  [
    'Which currencies can I use?',
    'Each account can have its own currency. Totals are converted to your family’s main currency using daily rates where one is available.',
  ],
  [
    'Can I leave later?',
    'Yes. You can delete your account in the app at any time. Your private records are erased, and shared ones stay with the family.',
  ],
];

function GoogleButton() {
  return (
    <a className="landing-cta" href="/api/auth/google">
      <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      Continue with Google
    </a>
  );
}

function SignInButtons() {
  return (
    <div className="landing-signin">
      <GoogleButton />
      {facebookEnabled() && (
        <a className="landing-cta landing-facebook" href="/api/auth/facebook">
          <FacebookLogo size={34} />
          Continue with Facebook
        </a>
      )}
    </div>
  );
}

function Brand() {
  return (
    <span className="landing-brand">
      <img src="/icon.svg" alt="" width="32" height="32" />
      KinFlow
    </span>
  );
}

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Brand />
        <a href="/?signin=1">Sign in</a>
      </header>
      <main id="main-content">
        <section className="landing-hero landing-leaves">
          <div className="landing-hero-copy">
            <h1>Yours, mine, ours.</h1>
            <p className="landing-lead">
              One calm app for family money. Share the household budget with your partner, and keep
              your own spending to yourself.
            </p>
            <SignInButtons />
            <p className="landing-small">
              Free. No bank login. Works in your browser, even offline.
            </p>
            <InAppBrowserNote />
            {demoEnabled() && <DemoEntry />}
          </div>
          <fieldset className="landing-phone">
            <legend>
              Tap the tabs on the phone.
              {scopes.map((s) => (
                <span key={s.id} data-scope={s.id}>
                  {s.note}
                </span>
              ))}
            </legend>
            <div className="landing-phone-screen">
              {scopes.map((s, i) => (
                <Image
                  key={s.id}
                  data-scope={s.id}
                  src={s.image}
                  alt={s.alt}
                  sizes="(max-width: 860px) 92vw, 470px"
                  loading={i ? 'lazy' : 'eager'}
                  fetchPriority={i ? 'low' : 'high'}
                />
              ))}
              <div className="landing-phone-tabs">
                {scopes.map((s, i) => (
                  <label key={s.id}>
                    <input type="radio" name="scope" value={s.id} defaultChecked={!i} />
                    <span>{s.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
        </section>

        <section className="landing-ledger">
          <div className="landing-intro">
            <h2>Sam can’t see the ring.</h2>
            <p>
              Alex and Sam share the groceries and the weekend cabin. Alex’s surprise and Sam’s
              climbing stay private. It’s one family budget, and each of them opens their own
              version of it.
            </p>
          </div>
          <div className="landing-ledger-table">
            <div className="landing-ledger-heads" aria-hidden="true">
              <span>Alex’s phone</span>
              <span>Sam’s phone</span>
            </div>
            <ul>
              {ledger.map((row) => (
                <li key={row.note} data-who={row.who}>
                  <span>
                    <strong>{row.name}</strong>
                    {row.note}
                  </span>
                  <span>
                    <strong>−{row.amount} EUR</strong>
                    <span className="landing-who">
                      {row.who !== 'both' && <Lock size={12} aria-hidden="true" />}
                      {visibility[row.who]}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="landing-small">The Morgans are made up. The app screens are real.</p>
          </div>
        </section>

        <section className="landing-split">
          <div className="landing-video">
            <video
              controls
              muted
              playsInline
              preload="none"
              width={1080}
              height={1080}
              poster="/landing/quick-entry.webp"
              aria-label="Adding a 12.80 EUR restaurant expense in KinFlow. The recording has no sound."
            >
              <source src="/landing/quick-entry.mp4" type="video/mp4" />
            </video>
          </div>
          <div>
            <h2>Amount, category, done.</h2>
            <p>
              KinFlow never asks for your bank password. You add what you spend yourself, right at
              the counter, and there’s no import to clean up later.
            </p>
            <p>
              No signal in the shop? Add it anyway. It’s saved on your phone and syncs when you’re
              back online.
            </p>
          </div>
        </section>

        <section className="landing-split landing-budget">
          <div>
            <h2>Know on the 22nd, not on the 1st.</h2>
            <p>
              The small mark on each budget shows where you’d expect to be today. The Morgans have
              room left for groceries. Restaurants have run past the mark, so there’s still time for
              a few dinners at home.
            </p>
          </div>
          <div className="landing-budget-cards">
            <Image
              src={groceries}
              alt="Groceries budget: 380.25 of 620 EUR spent, on pace."
              sizes="(max-width: 860px) 88vw, 480px"
            />
            <Image
              src={restaurants}
              alt="Restaurants budget: 192.50 of 240 EUR spent, ahead of pace."
              sizes="(max-width: 860px) 88vw, 480px"
            />
          </div>
        </section>

        <section className="landing-currency">
          <div>
            <h2>Paid in dollars, living in euros?</h2>
            <p>
              Enter what you sent and what actually arrived. KinFlow keeps the rate your bank really
              gave you, so your balances match your accounts.
            </p>
            <p>Give every account its own currency and still see one family total.</p>
          </div>
          <Image
            src={currency}
            alt="A transfer of 500 USD recorded as 457.35 EUR received, next to a euro card and a dollar account."
            sizes="(max-width: 860px) 100vw, 62vw"
          />
        </section>

        <section className="landing-split landing-more">
          <div className="landing-pair">
            <Image
              src={activity}
              alt="KinFlow activity screen with December’s transactions."
              sizes="(max-width: 860px) 54vw, 330px"
            />
            <Image
              src={insights}
              alt="KinFlow insights screen in dark mode with December’s income and spending."
              sizes="(max-width: 860px) 54vw, 330px"
            />
          </div>
          <div>
            <h2>The rest of the month, too.</h2>
            <dl>
              <dt>See where it went</dt>
              <dd>Look back month by month, by category or by a tag like #trip.</dd>
              <dt>Stay in step</dt>
              <dd>
                Turn on notifications to hear when shared money changes. They never show amounts.
              </dd>
              <dt>Ask your AI assistant</dt>
              <dd>
                Connect Claude, or a ChatGPT plan that supports custom connectors, and ask what the
                trip cost. It’s optional.
              </dd>
              <dt>Easy on the eyes</dt>
              <dd>Light and dark themes, on your phone and your computer.</dd>
            </dl>
          </div>
        </section>

        <section className="landing-start landing-leaves">
          <h2>Start with this week.</h2>
          <ol>
            <li>
              <h3>Sign in with Google{facebookEnabled() && ' or Facebook'}</h3>
              <p>
                No new password. KinFlow gets your name and profile picture, and doesn’t store your
                email address.
              </p>
            </li>
            <li>
              <h3>Add your accounts</h3>
              <p>Enter today’s balances. A card, a savings account, the cash in the drawer.</p>
            </li>
            <li>
              <h3>Invite your partner</h3>
              <p>Send a link. They join your family and see the shared side of things.</p>
            </li>
          </ol>
          <SignInButtons />
          <p className="landing-small">
            Tip: add KinFlow to your home screen. On iPhone, tap Share, then Add to Home Screen.
            Notifications on iPhone need this step.
          </p>
        </section>

        <section className="landing-faq" aria-labelledby="faq">
          <h2 id="faq">Good questions</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-close landing-leaves">
          <h2>Money, together.</h2>
          <p>Free for the whole family.</p>
          <SignInButtons />
        </section>
      </main>
      <footer className="landing-footer">
        <Brand />
        <nav aria-label="Legal">
          <Link href="/terms">Terms of Use</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </nav>
      </footer>
    </div>
  );
}
