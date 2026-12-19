import { cn } from "./cn";

export function Esqueleto({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-pulse rounded-md bg-painel-2", className)} />;
}
