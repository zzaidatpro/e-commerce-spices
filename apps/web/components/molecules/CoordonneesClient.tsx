'use client';

import { enregistrerCoordonneesAction } from '@/actions/actionDashboard';
import { Champ, Ligne, SectionModifiable, champ } from './SectionModifiable';

export type ProfilClient = {
  nom?: string | null;
  prenom?: string | null;
  email?: string | null;
  telephone?: string | null;
  whatsapp?: string | null;
  date_naissance?: string | null;
};

// « AAAA-MM-JJ » vers « JJ/MM/AAAA », sans passer par Date (décalage de fuseau)
const dateFr = (d?: string | null) => d?.split('-').reverse().join('/');

export function CoordonneesClient({ profil }: { profil: ProfilClient }) {
  return (
    <SectionModifiable
      titre="Informations personnelles"
      testId="coordonnees-client"
      rempli={Boolean(profil.nom && profil.prenom && profil.telephone)}
      enregistrer={enregistrerCoordonneesAction}
      fiche={
        <>
          <Ligne label="Nom" valeur={profil.nom} />
          <Ligne label="Prénom" valeur={profil.prenom} />
          <Ligne label="E-mail" valeur={profil.email} />
          <Ligne label="Téléphone" valeur={profil.telephone} />
          <Ligne label="WhatsApp" valeur={profil.whatsapp} />
          <Ligne label="Date de naissance" valeur={dateFr(profil.date_naissance)} />
        </>
      }
      champs={
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Champ id="nom" label="Nom">
              <input id="nom" name="nom" type="text" required defaultValue={profil.nom ?? ''} className={champ} />
            </Champ>
            <Champ id="prenom" label="Prénom">
              <input id="prenom" name="prenom" type="text" required defaultValue={profil.prenom ?? ''} className={champ} />
            </Champ>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Champ id="telephone" label="Téléphone">
              <input id="telephone" name="telephone" type="tel" required defaultValue={profil.telephone ?? ''} className={champ} />
            </Champ>
            <Champ id="whatsapp" label="WhatsApp">
              <input id="whatsapp" name="whatsapp" type="tel" defaultValue={profil.whatsapp ?? ''} className={champ} />
            </Champ>
            <Champ id="dateNaissance" label="Date de naissance">
              <input id="dateNaissance" name="dateNaissance" type="date" defaultValue={profil.date_naissance ?? ''} className={champ} />
            </Champ>
          </div>
        </>
      }
    />
  );
}
