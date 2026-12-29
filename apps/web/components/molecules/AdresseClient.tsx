'use client';

import { enregistrerAdresseDashboardAction } from '@/actions/actionDashboard';
import GoogleMapFieldWithPreview from './googleMapField';
import { Champ, Ligne, SectionModifiable, champ } from './SectionModifiable';

export type AdresseDashboard = {
  adresse_complete: string;
  type_lieu: 'maison' | 'magasin' | 'depot';
  url_google_maps: string | null;
  latitude: number | null;
  longitude: number | null;
};

const LIEUX = { maison: 'Maison', magasin: 'Magasin', depot: 'Dépôt' } as const;

export function AdresseClient({ adresse }: { adresse: AdresseDashboard | null }) {
  const url = adresse?.url_google_maps;

  return (
    <SectionModifiable
      titre="Adresse de livraison"
      testId="adresse-client"
      rempli={Boolean(adresse)}
      enregistrer={enregistrerAdresseDashboardAction}
      fiche={
        adresse && (
          <>
            <Ligne label="Adresse" valeur={adresse.adresse_complete} />
            <Ligne label="Type de lieu" valeur={LIEUX[adresse.type_lieu]} />
            <Ligne
              label="Google Maps"
              valeur={
                url && /^https?:\/\//i.test(url) ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="text-shop-orange hover:underline">
                    Voir sur la carte
                  </a>
                ) : null
              }
            />
          </>
        )
      }
      champs={
        <>
          {adresse ? (
            <Champ id="adresseComplete" label="Adresse complète">
              <textarea
                id="adresseComplete"
                name="adresseComplete"
                rows={2}
                required
                defaultValue={adresse.adresse_complete}
                className={champ}
              />
            </Champ>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Champ id="numero" label="N°">
                  <input id="numero" name="numero" type="text" placeholder="12" className={champ} />
                </Champ>
                <div className="col-span-2">
                  <Champ id="rue" label="Rue">
                    <input id="rue" name="rue" type="text" required placeholder="Rue Didouche Mourad" className={champ} />
                  </Champ>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Champ id="cite" label="Cité / Quartier">
                  <input id="cite" name="cite" type="text" placeholder="Dély Ibrahim" className={champ} />
                </Champ>
                <Champ id="ville" label="Ville">
                  <input id="ville" name="ville" type="text" required placeholder="Alger" className={champ} />
                </Champ>
                <Champ id="codePostal" label="Code postal">
                  <input id="codePostal" name="codePostal" type="text" placeholder="16047" className={champ} />
                </Champ>
              </div>
            </>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Champ id="lieu" label="Type de lieu">
              <select id="lieu" name="lieu" defaultValue={adresse?.type_lieu ?? 'maison'} className={champ}>
                {Object.entries(LIEUX).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>{libelle}</option>
                ))}
              </select>
            </Champ>
            <GoogleMapFieldWithPreview
              defaultValue={url ?? ''}
              defaultLat={adresse?.latitude != null ? String(adresse.latitude) : ''}
              defaultLong={adresse?.longitude != null ? String(adresse.longitude) : ''}
            />
          </div>
        </>
      }
    />
  );
}
