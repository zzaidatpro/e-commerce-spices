"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Package, User, Heart, Projector, Sprout } from "lucide-react";

const LIENS = [
  { href: "/gros/adresses", label: "Adresses", icon: MapPin },
  { href: "/gros/commandes", label: "Mes commandes", icon: Package },
  { href: "/gros/compte", label: "Mon compte", icon: User },
  { href: "/gros/favoris", label: "Mes favoris", icon: Heart },
  { href: "/gros", label: "Produits", icon: Sprout },
];

export function NavGros({
  variante = "bureau",
  onClick,
}: {
  variante?: "bureau" | "mobile";
  onClick?: () => void;
}) {
  const pathname = usePathname();

  if (variante === "mobile") {
    return (
      <div className="flex flex-col gap-2 w-full">
        {LIENS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            onClick={onClick}
            className={`text-sm font-medium py-2 border-b border-border/40 transition-colors ${
              pathname.startsWith(href) ? "text-shop-orange" : "text-foreground hover:text-shop-orange"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <nav className="flex items-center gap-6">
      {LIENS.map(({ href, label, icon: Icon }) => {
        const actif = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
              actif ? "text-shop-orange" : "text-foreground hover:text-shop-orange"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}