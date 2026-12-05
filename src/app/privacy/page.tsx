import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import PublicShell from "@/components/app/PublicShell";
import ContactEmailLink from "@/components/legal/ContactEmailLink";
import { Card } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Bhojpatra, the Bhojpatra app and the Bhojpatra Partner app collect, use, share, keep and delete your personal data.",
};

const EFFECTIVE_DATE = "5 December 2026";

const link = "font-semibold text-maroon underline-offset-2 hover:underline";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card as="section" id={id} padding="lg" className="scroll-mt-24">
      <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">{title}</h2>
      <div className="text-body mt-3 space-y-3 text-ink/70">{children}</div>
    </Card>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-maroon">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

const B = ({ children }: { children: ReactNode }) => (
  <strong className="font-semibold text-ink">{children}</strong>
);

const CONTENTS: { id: string; title: string }[] = [
  { id: "who", title: "Who we are" },
  { id: "collect", title: "What we collect" },
  { id: "apps", title: "The mobile apps" },
  { id: "use", title: "How we use your data" },
  { id: "share", title: "Who we share it with" },
  { id: "cookies", title: "Cookies and your browser" },
  { id: "retention", title: "How long we keep it" },
  { id: "rights", title: "Your rights" },
  { id: "children", title: "Children" },
  { id: "security", title: "Security" },
  { id: "grievance", title: "Grievance Officer" },
  { id: "changes", title: "Changes to this policy" },
];

/**
 * Privacy policy for the website and both mobile apps — the URL the app
 * stores list. Written from what the code actually collects (accounts,
 * bookings, Razorpay / UPI payments, refunds, vendor KYC, referral partners,
 * push tokens, the AI search assistant). Static copy, English; framed for the
 * Digital Personal Data Protection Act, 2023 and the IT Act, 2000.
 */
export default function PrivacyPage() {
  return (
    <PublicShell mainClassName="lg:pt-6!">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-5 sm:py-10">
        <header className="max-w-2xl">
          <p className="text-caption font-semibold uppercase tracking-wide text-maroon">Legal</p>
          <h1 className="text-app-title mt-2 text-ink">Privacy Policy</h1>
          <p className="text-caption mt-2 font-semibold text-ink">Effective date: {EFFECTIVE_DATE}</p>
          <p className="text-subtitle mt-3 text-ink/70">
            This policy explains what personal data Bhojpatra collects, why, who we share it with,
            how long we keep it, and the rights you have over it under India&apos;s Digital
            Personal Data Protection Act, 2023 and the Information Technology Act, 2000.
          </p>
        </header>

        <nav aria-label="On this page" className="mt-6">
          <Card padding="md">
            <p className="text-caption font-semibold uppercase tracking-wide text-maroon">On this page</p>
            <ol className="text-body mt-2 grid list-decimal gap-x-6 gap-y-1 pl-5 text-ink/70 sm:grid-cols-2">
              {CONTENTS.map((c) => (
                <li key={c.id}>
                  <a href={`#${c.id}`} className="hover:text-maroon hover:underline">
                    {c.title}
                  </a>
                </li>
              ))}
            </ol>
          </Card>
        </nav>

        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
          <Section id="who" title="1. Who we are">
            <p>
              Bhojpatra is a feast and event booking marketplace based in Lucknow. Customers book
              caterers (Single Stall, Multi-Brand and Bhojpatra Special packages, priced per
              plate), event venues, baina and gift boxes, and event essentials. Vendors — caterers,
              venue owners and sweet houses — list their services and receive orders, and referral
              partners earn commission on bookings they refer.
            </p>
            <p>This policy covers:</p>
            <List
              items={[
                <>the website <B>www.bhojpatra.co.in</B>;</>,
                <>the <B>Bhojpatra</B> app for customers, on Android and iPhone;</>,
                <>the <B>Bhojpatra Partner</B> app for vendors and referral partners, on Android and iPhone.</>,
              ]}
            />
            <p>
              For the personal data described here, Bhojpatra is the &ldquo;Data Fiduciary&rdquo;
              under the DPDP Act.
            </p>
          </Section>

          <Section id="collect" title="2. What we collect">
            <p>We collect only what we need to run your account, your bookings and our marketplace.</p>
            <p><B>Account</B></p>
            <List
              items={[
                "Name, email address and mobile number.",
                "Your password, stored only as a one-way scrypt hash — we never store or see it in plain text.",
                "Your role (customer, vendor or partner) and preferred language.",
              ]}
            />
            <p><B>Bookings</B></p>
            <List
              items={[
                "Event details: occasion, date and time, number of guests, venue or event address, city, diet preference and menu choices.",
                "Notes you add, the vendors booked, prices, invoices and booking status.",
                "Ratings, reviews and review photos you choose to post.",
              ]}
            />
            <p><B>Payments and refunds</B></p>
            <List
              items={[
                <>Card, UPI and net-banking payments are processed by <B>Razorpay</B>. Bhojpatra never receives or stores your card number, CVV or UPI PIN; we keep the Razorpay order and payment IDs, amounts and status.</>,
                "If you pay by scanning our UPI QR code, we collect the UTR (transaction reference) and the payment screenshot you upload, so our team can match your payment.",
                "If a refund can't go back to your original payment method, the UPI ID or bank account (account number and IFSC) you give us to receive it.",
              ]}
            />
            <p><B>Vendors</B></p>
            <List
              items={[
                "Business details: business name, city, cuisines, menus, prices, availability, logo and photos of dishes, stalls and venues.",
                "KYC for verification: PAN, Aadhaar number, GSTIN and FSSAI licence, and copies of those documents you upload.",
                "Payout details: bank account and IFSC, UPI ID or UPI QR code, and a cancelled cheque if provided.",
              ]}
            />
            <p>
              Customers see a vendor&apos;s business name, city, GSTIN and FSSAI licence on the
              &ldquo;Sold by&rdquo; line at checkout. PAN and Aadhaar are used only by our team for
              verification and payouts and are never shown to customers.
            </p>
            <p><B>Referral partners</B></p>
            <List
              items={[
                "Name, mobile number, email, city and, for venue owners, business name and GSTIN.",
                "Your referral code, the bookings made with it and the commission you earn.",
              ]}
            />
            <p><B>Other things you send us</B></p>
            <List
              items={[
                "Contact-form enquiries, special-event requests and support tickets.",
                <>Questions you type or speak to the search assistant (see <a href="#use" className={link}>section 4</a>).</>,
                "A push notification token from the apps, if you allow notifications (see section 3).",
              ]}
            />
          </Section>

          <Section id="apps" title="3. The mobile apps">
            <p>The Bhojpatra and Bhojpatra Partner apps collect the same account and booking data as the website.</p>
            <List
              items={[
                <>The apps <B>do not collect your location, contacts or microphone</B>, or your browsing history.</>,
                "The camera or photo library is used only when you choose to pick a photo — for example a payment screenshot, or a vendor's dish photos.",
                "The apps contain no advertising, tracking or crash-reporting SDKs. Nothing is used to track you across other apps or for advertising, and we never sell your data.",
              ]}
            />
            <p>
              <B>Push notifications.</B> If you allow notifications, the app sends us a push token, a
              device identifier issued by Expo, the service that delivers our notifications through
              Google Firebase Cloud Messaging and Apple Push Notification service. We link it to
              your account and use it only to tell you about your bookings, orders, payments,
              refunds, payouts and listing reviews. You can turn notifications off in the app or in
              your phone&apos;s settings at any time. We delete the token when you sign out or delete
              your account.
            </p>
          </Section>

          <Section id="use" title="4. How we use your data">
            <List
              items={[
                "To create and secure your account and keep you signed in.",
                "To take, price and manage bookings, and to pass the order to the vendor fulfilling it.",
                "To collect payments, issue invoices, process refunds and pay vendors and partners.",
                "To verify vendors (KYC) before their listing goes live, and to show customers the seller details the law requires.",
                "To credit referral partners for the bookings they refer.",
                "To send booking emails and app notifications, and to answer your enquiries and support tickets.",
                "To keep the records Indian tax, accounting and consumer-protection law requires.",
                "To prevent fraud and misuse, such as self-referrals.",
              ]}
            />
            <p>
              <B>Search assistant.</B> When the AI search assistant is switched on, the questions
              you type (or speak — your browser turns speech into text) are sent to our AI
              provider, Anthropic, to generate an answer. Don&apos;t include personal details you
              don&apos;t want shared. When it is off, answers come from our own scripted knowledge
              base.
            </p>
            <p>
              We process your data to provide the service you asked for, on the basis of your
              consent, and where the law requires us to (for example, tax records).
            </p>
          </Section>

          <Section id="share" title="5. Who we share it with">
            <p>We never sell your personal data. We share it only as follows:</p>
            <List
              items={[
                <><B>The vendor you book</B> receives your name, phone number, email, event address and booking details, so they can deliver your event.</>,
                <><B>Referral partners</B> can see the bookings made with their referral code, so they can track their commission.</>,
                <><B>Customers</B> see a vendor&apos;s public listing and &ldquo;Sold by&rdquo; details.</>,
              ]}
            />
            <p>And with service providers who process data for us, only to provide their service:</p>
            <List
              items={[
                <><B>Razorpay</B> — payments, refunds and vendor payouts.</>,
                <><B>Resend</B> — sending booking and account emails.</>,
                <><B>Vercel</B> — website hosting and file storage.</>,
                <><B>Neon</B> — our database.</>,
                <><B>Anthropic</B> — the AI search assistant, when switched on.</>,
                <><B>Expo, Google and Apple</B> — delivering app push notifications.</>,
                <><B>OpenStreetMap or Google Maps</B> — turning your browser&apos;s location into a city, if you allow it.</>,
              ]}
            />
            <p>
              Some of these providers may process data outside India. We may also disclose data
              when the law, a court or a government authority requires it.
            </p>
          </Section>

          <Section id="cookies" title="6. Cookies and your browser">
            <List
              items={[
                "A secure, HTTP-only session cookie keeps you signed in, and a cookie remembers your language.",
                "Your browser's local storage keeps things like your cart, unfinished booking drafts and chosen city on your device.",
                "If you allow location on the website, your browser's location is used once to work out your city; only the city is kept, in your browser.",
              ]}
            />
            <p>We don&apos;t use advertising cookies. You can clear cookies and site data in your browser at any time; you&apos;ll be signed out.</p>
          </Section>

          <Section id="retention" title="7. How long we keep it">
            <List
              items={[
                "Account data: while your account is open. When you delete it, your profile is removed.",
                "Bookings, invoices, payment, refund and payout records: kept for as long as Indian tax and accounting law requires, even after you delete your account. Your phone number and event address are removed from your bookings when you delete your account.",
                "Vendor KYC and payout details: while the vendor account is active and until any final settlement is paid, then as long as the law requires.",
                "Push tokens: until you sign out, turn notifications off, or delete your account.",
                "Enquiries and support tickets: as long as needed to handle them and keep a record of what was agreed.",
              ]}
            />
          </Section>

          <Section id="rights" title="8. Your rights">
            <p>Under the DPDP Act you can:</p>
            <List
              items={[
                <><B>Access</B> a summary of the personal data we hold about you and how it is used.</>,
                <><B>Correct or update</B> it — edit your name and phone in your account, or ask us.</>,
                <><B>Delete</B> it — in the app (Account → Settings &amp; privacy → Delete my account) or on our <Link href="/delete-account" className={link}>account deletion page</Link>. Records the law requires us to keep are kept, as described above.</>,
                <><B>Withdraw consent</B> — for example turn off notifications or location, or delete your account. This doesn&apos;t affect what we did before.</>,
                <><B>Nominate</B> someone to exercise these rights for you in case of death or incapacity.</>,
                <><B>Raise a grievance</B> with our Grievance Officer (section 11), and if it isn&apos;t resolved, with the Data Protection Board of India.</>,
              ]}
            />
            <p>
              To use any of these rights, write to us through the{" "}
              <Link href="/contact" className={link}>contact page</Link> or at <ContactEmailLink />.
              We may need to verify it&apos;s you first.
            </p>
          </Section>

          <Section id="children" title="9. Children">
            <p>
              Bhojpatra is meant for people aged 18 and over. We don&apos;t knowingly collect
              personal data from children. If you believe a child has given us their data, contact
              us and we&apos;ll delete it.
            </p>
          </Section>

          <Section id="security" title="10. Security">
            <List
              items={[
                "All data travels over HTTPS.",
                "Passwords are stored only as scrypt hashes.",
                "Sessions use signed, HTTP-only cookies.",
                "KYC documents and payout details are kept private: only our admin team and the vendor who uploaded them can open them.",
              ]}
            />
            <p>
              No system is perfectly secure. If a breach affects your personal data, we will inform
              you and the authorities as the law requires.
            </p>
          </Section>

          <Section id="grievance" title="11. Grievance Officer">
            <p>
              For any question, complaint or request about your personal data, contact:
            </p>
            <p>
              <B>Grievance Officer, Bhojpatra</B>
              <br />
              Lucknow, Uttar Pradesh, India
              <br />
              Email: <ContactEmailLink />
              <br />
              Or use our <Link href="/contact" className={link}>contact page</Link>.
            </p>
            <p>
              We acknowledge complaints within 48 hours and aim to resolve them within one month,
              as the Consumer Protection (E-Commerce) Rules, 2020 require.
            </p>
          </Section>

          <Section id="changes" title="12. Changes to this policy">
            <p>
              We may update this policy as our services or the law change. We&apos;ll change the
              effective date above, and tell you by email or in the app if a change is significant.
            </p>
            <p>
              See also our <Link href="/terms" className={link}>Terms</Link> and{" "}
              <Link href="/refund" className={link}>Refund Policy</Link>.
            </p>
          </Section>
        </div>
      </div>
    </PublicShell>
  );
}
