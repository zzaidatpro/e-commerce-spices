"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, Mail, ShoppingCart, Sprout, Truck } from "lucide-react";
import type { RoleSite } from "@repo/lib";
import { useQuantitePanier } from "@/components/molecules/IconePanier";

// Page « longue » : au moins deux écrans de contenu
const RATIO_PAGE_LONGUE = 2;
// En haut de page, le header suffit
const SEUIL_HAUT_PX = 300;
// Petits mouvements ignorés pour éviter le clignotement
const DELTA_PX = 8;

/**
 * Barre flottante des pages longues : cachée quand on descend, visible quand on remonte,
 * retirée en haut de page et dès que le vrai footer est à l'écran.
 */
export function SmartFooter({ role, footerRef }: { role: RoleSite; footerRef: RefObject<HTMLElement | null> }) {
  const pathname = usePathname();
  const { quantite, estGros } = useQuantitePanier();
  const [longue, setLongue] = useState(false);
  const [remonte, setRemonte] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  // Écouteurs branchés (utile aux tests e2e)
  const [pret, setPret] = useState(false);
  const dernierY = useRef(0);

  const estLivreur = role === "livreur";

  // Nouvelle page : barre cachée jusqu'au prochain mouvement vers le haut
  useEffect(() => {
    setRemonte(false);
    dernierY.current = window.scrollY;
  }, [pathname]);

  // Longueur de page, recalculée quand le contenu change (chargements, accordéons...)
  useEffect(() => {
    const mesurer = () =>
      setLongue(document.documentElement.scrollHeight > window.innerHeight * RATIO_PAGE_LONGUE);
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(document.body);
    window.addEventListener("resize", mesurer);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", mesurer);
    };
  }, []);

  // Sens du défilement
  useEffect(() => {
    let image = 0;
    const surDefilement = () => {
      if (image) return;
      image = requestAnimationFrame(() => {
        image = 0;
        const y = window.scrollY;
        if (y < SEUIL_HAUT_PX) setRemonte(false);
        else if (y < dernierY.current - DELTA_PX) setRemonte(true);
        else if (y > dernierY.current + DELTA_PX) setRemonte(false);
        else return;
        dernierY.current = y;
      });
    };
    window.addEventListener("scroll", surDefilement, { passive: true });
    setPret(true);
    return () => {
      window.removeEventListener("scroll", surDefilement);
      if (image) cancelAnimationFrame(image);
    };
  }, []);

  // Le vrai footer prend le relais
  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setFooterVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [footerRef]);

  const visible = longue && remonte && !footerVisible;

  const remonter = () => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" });
  };

  const item =
    "flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-semibold text-foreground hover:text-shop-orange hover:bg-muted/60 transition-colors";

  return (
    <nav
      aria-label="Raccourcis"
      aria-hidden={!visible}
      inert={!visible}
      data-testid="smart-footer"
      data-visible={visible}
      data-pret={pret}
      className={`fixed z-40 bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 mb-[env(safe-area-inset-bottom)]
        flex items-center gap-1 p-1.5 rounded-2xl border border-border bg-background/95 backdrop-blur shadow-xl
        transition-all duration-300 motion-reduce:transition-none
        ${visible ? "translate-y-0 opacity-100" : "translate-y-[150%] opacity-0 pointer-events-none"}`}
    >
      <button type="button" onClick={remonter} className={item} aria-label="Retour en haut de la page">
        <ArrowUp className="w-4 h-4" />
        <span>Haut</span>
      </button>

      {estLivreur ? (
        <Link href="/livraisons" className={item}>
          <Truck className="w-4 h-4" />
          <span>Livraisons</span>
        </Link>
      ) : (
        <>
          <Link href={estGros ? "/gros" : "/products"} className={item}>
            <Sprout className="w-4 h-4" />
            <span>Catalogue</span>
          </Link>
          <Link href={estGros ? "/gros/panier" : "/cart"} className={`${item} relative`}>
            <ShoppingCart className="w-4 h-4" />
            <span>Panier{quantite > 0 ? ` (${quantite})` : ""}</span>
          </Link>
        </>
      )}

      <Link href="/contact" className={item}>
        <Mail className="w-4 h-4" />
        <span>Contact</span>
      </Link>
    </nav>
  );
}
