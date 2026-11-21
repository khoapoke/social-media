export type ClassValue = string | false | null | undefined;

/** Ghép các class Tailwind có điều kiện: cn("a", isActive && "b") */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
