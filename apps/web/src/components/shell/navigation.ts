import type { LucideIcon } from "lucide-react";
import { Compass, Film, Home, Trophy } from "lucide-react";

export interface PrimaryNavItem {
  id: "inicio" | "competicoes" | "vision" | "playbook";
  label: string;
  href: "/" | "/competicoes" | "/vision" | "/playbook";
  icon: LucideIcon;
  tagline: string;
}

export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  {
    id: "inicio",
    label: "Início",
    href: "/",
    icon: Home,
    tagline: "Central esportiva",
  },
  {
    id: "competicoes",
    label: "Competições",
    href: "/competicoes",
    icon: Trophy,
    tagline: "Viver e organizar",
  },
  {
    id: "vision",
    label: "Vision",
    href: "/vision",
    icon: Film,
    tagline: "Observar e analisar",
  },
  {
    id: "playbook",
    label: "Playbook",
    href: "/playbook",
    icon: Compass,
    tagline: "Aprender o jogo",
  },
] as const;

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
