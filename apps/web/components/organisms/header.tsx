"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import Logo from "../atoms/logo";
import NavBar from "../molecules/navBar";
import AdminBar from "../molecules/AdminBar";
import { menuPourRole, type RoleSite } from "@repo/lib";
import { NotificationBell } from "@/components/molecules/NotificationBell";
import { CartSheet } from "@/components/molecules/CartSheet";
import { IconePanier } from "@/components/molecules/IconePanier";
import { useTarif } from "@/lib-web/useTarif";
import { NavGros } from "@/components/molecules/NavGros";

interface HeaderProps {
  role: RoleSite;
}

export default function Header({ role }: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [cartOuvert, setCartOuvert] = useState(false)
  const estLivreur = role === "livreur";
  const estGros = useTarif() === "gros";
  const liens = menuPourRole(role);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center justify-start">
          <Logo />
        </div>

        {/* Menu bureau : à partir de 900px */}
        <div className="hidden min-[900px]:flex items-center justify-center flex-1 px-8">
          {estGros ? <NavGros /> : <NavBar role={role} />}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <AdminBar />
          <NotificationBell />

          {/* Panier : visible sur toutes les tailles, sauf pour le livreur */}
          {!estLivreur && <IconePanier onOuvrir={() => setCartOuvert(true)} />}

          {/* Burger : en dessous de 900px */}
          <div className="flex min-[900px]:hidden items-center ml-1">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 text-foreground hover:text-shop-orange rounded-md transition-colors cursor-pointer"
              aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
            >
              {isOpen ? <X className="w-6 h-6 text-shop-orange" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="min-[900px]:hidden w-full bg-background border-b border-border shadow-xl py-4 px-6 flex flex-col gap-3 z-50">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
            Navigation
          </span>
          {estGros ? (
            <NavGros variante="mobile" onClick={() => setIsOpen(false)} />
          ) : (
            <div className="flex flex-col gap-2 w-full">
              {liens.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="text-sm font-medium text-foreground hover:text-shop-orange transition-colors py-2 border-b border-border/40"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
      <CartSheet isOpen={cartOuvert} onClose={() => setCartOuvert(false)} />
    </header>
  );
}
