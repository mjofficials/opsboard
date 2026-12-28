import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div data-hide-loader className="flex min-h-screen flex-col items-center justify-center p-4 text-center">
      <h1 className="mb-4 text-8xl font-bold tracking-tight text-primary">
        <span className="sr-only">404</span>
        <span aria-hidden="true" className="flex items-center gap-3">4<LogoMark className="size-20" />4</span>
      </h1>
      <h2 className="text-2xl font-semibold mb-2">Page Not Found</h2>
      <p className="text-muted-foreground mb-8 max-w-md">
        The page you are looking for doesn&apos;t exist or has been moved.
      </p>
      <Button asChild>
        <Link href="/">Return Home</Link>
      </Button>
    </div>
  );
}
