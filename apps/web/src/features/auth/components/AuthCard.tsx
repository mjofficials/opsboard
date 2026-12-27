import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AuthCardProps {
  title: string;
  description: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
}

export function AuthCard({ title, description, error, children }: AuthCardProps) {
  return (
    <Card className="w-full border-0 shadow-xl dark:border-zinc-800 sm:border">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold tracking-tight text-center">{title}</CardTitle>
        <CardDescription className="text-center">{description}</CardDescription>
        {error && (
          <div role="alert" className="p-3 mt-3 text-sm text-red-500 bg-red-100 rounded-md dark:bg-red-900/30 dark:text-red-400">
            {error}
          </div>
        )}
      </CardHeader>
      {children}
    </Card>
  );
}
