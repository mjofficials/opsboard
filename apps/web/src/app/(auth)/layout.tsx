import { Logo } from "@/components/brand/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-7 p-4">
      <Logo />
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
