import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Chip({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn("chip", className)} {...props} />;
}
