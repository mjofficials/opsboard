import Image from "next/image";
import { Building2, Ticket, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StartButton } from "@/features/landing/components/StartButton";

const FEATURES = [
  {
    icon: Ticket,
    title: "Projects and tickets",
    text: "Give every ticket a status, a priority and one person who owns it. Discuss it in the comments, and find it again with search and filters.",
  },
  {
    icon: Users,
    title: "Teams and roles",
    text: "Invite people by email as an admin, member or viewer. Everyone sees what is assigned to them as soon as they open the dashboard.",
  },
  {
    icon: Building2,
    title: "Several organizations",
    text: "Work with more than one client or company from a single account. Each organization only sees its own data.",
  },
];

const PLANS = [
  { name: "Free", limits: "Up to 3 projects and 5 members", note: "Everything you need to run a small team." },
  {
    name: "Pro",
    limits: "Unlimited projects and up to 25 members",
    note: "Payments are a demo for now: you can upgrade with a test card, and no real money is charged.",
  },
];

const SCREENSHOT_ALT = "The Opsboard dashboard, with ticket counts, charts and a list of tickets";
const SCREENSHOT = {
  width: 2560,
  height: 1600,
  sizes: "(min-width: 1152px) 1104px, 100vw",
};

export default function LandingPage() {
  return (
    <>
      <section className="mx-auto max-w-3xl pt-12 text-center sm:pt-20">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Projects, tickets and teams in one place
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-balance">
          For small teams that want to see who is doing what, and need less than Jira.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <StartButton size="lg">Get started free</StartButton>
          <Button asChild size="lg" variant="outline"><a href="#features">See how it works</a></Button>
        </div>
      </section>

      <div className="mt-14 overflow-hidden rounded-2xl border bg-card shadow-glass">
        <Image {...SCREENSHOT} alt={SCREENSHOT_ALT} src="/landing/dashboard-light.png" priority className="h-auto w-full dark:hidden" />
        <Image {...SCREENSHOT} alt={SCREENSHOT_ALT} src="/landing/dashboard-dark.png" className="hidden h-auto w-full dark:block" />
      </div>

      <section id="features" aria-labelledby="features-title" className="scroll-mt-8 pt-24">
        <h2 id="features-title" className="text-3xl font-semibold tracking-tight">How it works</h2>
        <ul className="mt-8 grid gap-10 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="plans-title" className="pt-24">
        <h2 id="plans-title" className="text-3xl font-semibold tracking-tight">Free to use</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {PLANS.map(({ name, limits, note }) => (
            <li key={name} className="rounded-xl border bg-card p-6 shadow-glass">
              <h3 className="text-lg font-semibold">{name}</h3>
              <p className="mt-2 font-medium">{limits}</p>
              <p className="mt-2 leading-relaxed">{note}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
