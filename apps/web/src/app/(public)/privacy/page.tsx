import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy policy | Opsboard",
  description: "What Opsboard stores about you, who handles it, and how to have it deleted",
};

/** Everyone who receives personal data. Keep this in step with the services the app really uses. */
const SERVICES = [
  ["Vercel", "Runs the website"],
  ["Render", "Runs the server that handles your requests"],
  ["Supabase", "Stores the database, with your account and your work, and organization logos"],
  ["Resend", "Sends our emails, so it receives your email address and what the email says"],
  ["Razorpay", "Handles the demo payments. It receives your name and email address, and what you enter in its payment window"],
];

const Contact = () => <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-primary underline">{CONTACT_EMAIL}</a>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

const List = ({ children }: { children: React.ReactNode }) => <ul className="list-disc space-y-2 pl-5">{children}</ul>;

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl pt-10 leading-relaxed">
      <h1 className="text-4xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-3">Last updated on 30 December 2026</p>
      <p className="mt-6">
        Opsboard is run by Manojkumar Marimuthu in India. This page says what Opsboard stores about you, why, and
        what you can do about it. If anything is unclear, write to <Contact />.
      </p>

      <Section title="What we store">
        <List>
          <li><strong>Your account:</strong> your name, email address and password. The password is stored as a hash, so we cannot read it.</li>
          <li><strong>Your work:</strong> organizations and their logos, projects, tickets, comments, and who they are assigned to.</li>
          <li><strong>Invitations:</strong> the email address and role of everyone who is invited, even if they never join.</li>
          <li><strong>Subscriptions:</strong> the plan of your organization, and the number and status of its subscription. We never see or store card details.</li>
        </List>
        <p>
          The server also uses your IP address for a short time to limit repeated sign-in attempts. The companies that
          run our servers keep their own technical logs, which can contain IP addresses.
        </p>
      </Section>

      <Section title="Why we use it">
        <p>
          Only to run Opsboard: to sign you in, show your team its work, send emails about your account and
          invitations, and keep the service safe. We do not sell your data, show ads or use tracking tools.
        </p>
      </Section>

      <Section title="Who can see it">
        <p>
          Members of an organization can see its projects, tickets and comments, and the names and email addresses of
          the other members. Logos can be opened by anyone who has their address. We look at your data only to fix a
          problem, to keep the service safe, when you ask us to, or when the law requires it.
        </p>
        <p>These companies handle data for us, some of them outside India:</p>
        <dl className="divide-y rounded-xl border bg-card px-5">
          {SERVICES.map(([name, purpose]) => (
            <div key={name} className="py-3 sm:flex sm:gap-6">
              <dt className="w-24 shrink-0 font-medium">{name}</dt>
              <dd>{purpose}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Cookies and browser storage">
        <p>
          One cookie keeps you signed in, for up to a day. Another remembers whether the sidebar is open. Your browser
          also remembers your name, email address and organizations, the page you were on, and your choice of light or
          dark mode. Razorpay can set its own cookies when you open its payment window.
        </p>
      </Section>

      <Section title="How long we keep it, and how to delete it">
        <List>
          <li><strong>Your work:</strong> kept until someone deletes it. Owners can delete a whole organization, with everything in it, under Settings.</li>
          <li><strong>Your account:</strong> write to <Contact /> from the address you signed up with, and we will delete it. Your comments are deleted too. Projects and tickets you created stay with their organization, without your name.</li>
        </List>
        <p>Backups and logs at the companies above can hold copies for a while after that.</p>
      </Section>

      <Section title="Your rights">
        <p>
          You can ask for a copy of your data, have it corrected or deleted, or complain about how we handle it. Write
          to <Contact />. If you were invited but do not want an account, you can ask us to remove your email address.
        </p>
      </Section>

      <Section title="Children">
        <p>Opsboard is meant for people aged 18 or over.</p>
      </Section>

      <Section title="Changes">
        <p>If this policy changes, we update this page and the date at the top. We email you about important changes.</p>
      </Section>
    </article>
  );
}
