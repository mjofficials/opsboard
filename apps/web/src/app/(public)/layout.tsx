import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SignInButton, StartButton } from "@/features/landing/components/StartButton";
import { CONTACT_EMAIL } from "@/lib/contact";

/** Pages that anyone can read. They never call the API, so they do not wait for it. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-hide-loader className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between gap-4 py-5">
        <Link href="/" aria-label="Opsboard home"><Logo className="gap-2 text-xl" /></Link>
        <nav className="flex items-center gap-2">
          <SignInButton />
          <StartButton>Get started</StartButton>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-24 flex flex-col gap-4 border-t py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>Opsboard is made in India by Manojkumar Marimuthu.</p>
        <nav aria-label="Footer" className="flex gap-6">
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline">Contact</a>
          <a href="https://github.com/mjofficials/opsboard" className="hover:underline">GitHub</a>
        </nav>
      </footer>
    </div>
  );
}
