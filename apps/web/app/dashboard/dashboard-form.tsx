'use client';

import SessionTimeMolecule from '@/components/molecules/SessionTimeMolecule';
import OrderHistoryMolecule from '@/components/molecules/OrderHistoryMolecule';
import { CoordonneesClient, type ProfilClient } from '@/components/molecules/CoordonneesClient';
import { AdresseClient, type AdresseDashboard } from '@/components/molecules/AdresseClient';
import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';

interface DashboardFormProps {
  initialProfile: ProfilClient;
  initialAdresse: AdresseDashboard | null;
  initialOrders?: any[];
}

export default function DashboardForm({ initialProfile, initialAdresse, initialOrders = [] }: DashboardFormProps) {
  return (
    <div className="max-w-6xl mx-auto py-8 px-4 flex flex-col gap-6">
      
     {/* En-tête de la page */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
      <div className="flex flex-col gap-1 text-center sm:text-left">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Mon Tableau de Bord</h1>
        <p className="text-sm text-muted-foreground">
          Gérez vos informations personnelles, votre adresse de livraison et suivez vos commandes.
        </p>
      </div>
      
      {/* Bouton "Mes commandes" placé à droite */}
      <Link
        href="/orders"
        className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-shop-orange hover:bg-shop-orange/90 text-white font-semibold text-xs rounded-xl transition-colors shadow-xs self-center sm:self-auto"
      >
        <ShoppingBag className="w-4 h-4" />
        <span>Mes commandes</span>
      </Link>
    </div>

      {/* Grid principale 2 Colonnes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Colonne gauche : coordonnées et adresse */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <CoordonneesClient profil={initialProfile} />
          <AdresseClient adresse={initialAdresse} />
        </div>

        {/* Colonne droite (5 cols) : Temps passé & Historique de commande */}
        <div className="lg:col-span-5 flex flex-col gap-6 sticky top-20">
          {/* Molécule temps passé */}
          <SessionTimeMolecule />

          {/* Molécule historique des achats */}
          <OrderHistoryMolecule orders={initialOrders} />
        </div>

      </div>
    </div>
  );
}