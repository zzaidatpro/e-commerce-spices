'use client';

import { useState, useTransition, type FormEvent } from 'react';
import {
  CHAMPS_MODIFIABLES_GROS,
  LIBELLE_STATUT_MODIFICATION_GROS,
  type ChampModifiableGros,
  type StatutModificationGros,
} from '@repo/database';
import { saisirCodeModificationAction, soumettreModificationGrosAction } from '@/actions/actionModificationGros';

export type Identifiants = Record<ChampModifiableGros | 'nif' | 'nis', string>;

export type DemandeModification = {
  id: string;
  statut: StatutModificationGros;
  nouvelles_valeurs: Partial<Record<ChampModifiableGros, string>>;
  code_expire_at: string | null;
  echeance_documents: string | null;
  tentatives_code: number;
  motif_refus: string | null;
  created_at: string;
};

type Msg = { ok: boolean; texte: string } | null;

const MAX_TENTATIVES = 5;
const champ =
  'w-full px-3 py-2 border border-border rounded-xl bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-shop-orange/50';
const bouton = 'px-5 py-2.5 text-white font-bold text-sm rounded-xl disabled:opacity-50';
const date = (d: string) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

function Ligne({ label, valeur }: { label: string; valeur: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4 py-2 border-b border-border/40 last:border-0">
      <dt className="sm:w-40 shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground break-all">{valeur}</dd>
    </div>
  );
}

function Message({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p role="status" className={`text-sm ${msg.ok ? 'text-green-600' : 'text-destructive'}`}>
      {msg.texte}
    </p>
  );
}

export function CoordonneesGros({
  identifiants,
  demandeOuverte,
  derniereRefusee,
}: {
  identifiants: Identifiants;
  demandeOuverte: DemandeModification | null;
  derniereRefusee: DemandeModification | null;
}) {
  const [edition, setEdition] = useState(false);
  const actuelles = (): Record<ChampModifiableGros, string> => ({
    raison_sociale: identifiants.raison_sociale,
    adresse: identifiants.adresse,
    wilaya: identifiants.wilaya,
    activite: identifiants.activite,
    num_rc: identifiants.num_rc,
    rib: identifiants.rib,
  });
  const [valeurs, setValeurs] = useState(actuelles);
  const [code, setCode] = useState('');
  // Vit au niveau de la section : le formulaire est remplacé par le suivi après l'envoi
  const [msg, setMsg] = useState<Msg>(null);
  const [isPending, startTransition] = useTransition();

  const modifies = CHAMPS_MODIFIABLES_GROS.filter(({ nom }) => valeurs[nom].trim() !== identifiants[nom]);

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMsg(null);
    const envoi = Object.fromEntries(modifies.map(({ nom }) => [nom, valeurs[nom].trim()]));
    startTransition(async () => {
      const r = await soumettreModificationGrosAction(envoi);
      setMsg({ ok: r.ok, texte: r.message });
      if (r.ok) setEdition(false);
    });
  };

  const saisirCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!demandeOuverte) return;
    setMsg(null);
    startTransition(async () => {
      const r = await saisirCodeModificationAction(demandeOuverte.id, code);
      setMsg({ ok: r.ok, texte: r.message });
      setCode('');
    });
  };

  return (
    <section
      data-testid="coordonnees-gros"
      className="p-6 bg-background border border-border/80 rounded-2xl space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Coordonnées de l’entreprise</h2>
        {!demandeOuverte && !edition && (
          <button
            type="button"
            onClick={() => {
              setMsg(null);
              setValeurs(actuelles());
              setEdition(true);
            }}
            className={`${bouton} bg-shop-orange`}
          >
            Demander une modification
          </button>
        )}
      </div>

      {!edition && (
        <dl>
          {CHAMPS_MODIFIABLES_GROS.map(({ nom, label }) => (
            <Ligne key={nom} label={label.replace(' (20 chiffres)', '')} valeur={identifiants[nom]} />
          ))}
          <Ligne label="NIF" valeur={identifiants.nif} />
          <Ligne label="NIS" valeur={identifiants.nis} />
        </dl>
      )}

      {edition && (
        <form onSubmit={soumettre} className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Toute modification est soumise à la validation de l’équipe, qui peut vous demander des justificatifs.
            Vos coordonnées actuelles restent en vigueur jusqu’à l’approbation.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CHAMPS_MODIFIABLES_GROS.map(({ nom, label }) => (
              <label key={nom} className="flex flex-col gap-1.5 text-xs">
                <span className="font-semibold text-foreground">{label}</span>
                <input
                  name={nom}
                  value={valeurs[nom]}
                  onChange={(e) => setValeurs((v) => ({ ...v, [nom]: e.target.value }))}
                  required
                  maxLength={nom === 'rib' ? 20 : 200}
                  inputMode={nom === 'rib' ? 'numeric' : undefined}
                  className={champ}
                />
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            NIF ({identifiants.nif}) et NIS ({identifiants.nis}) : non modifiables en ligne, contactez l’équipe.
          </p>
          <Message msg={msg} />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isPending || modifies.length === 0}
              className={`${bouton} bg-shop-orange`}
            >
              {isPending ? 'Envoi…' : 'Envoyer la demande'}
            </button>
            <button
              type="button"
              onClick={() => setEdition(false)}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-border"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {!edition && <Message msg={msg} />}

      {demandeOuverte && (
        <div data-testid="demande-modification" className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Demande de modification du {date(demandeOuverte.created_at)} :{' '}
            <span className="text-amber-700 dark:text-amber-400">
              {LIBELLE_STATUT_MODIFICATION_GROS[demandeOuverte.statut]}
            </span>
          </p>
          <ul className="text-xs space-y-1">
            {CHAMPS_MODIFIABLES_GROS.filter(({ nom }) => demandeOuverte.nouvelles_valeurs[nom] !== undefined).map(
              ({ nom, label }) => (
                <li key={nom}>
                  <span className="text-muted-foreground">{label.replace(' (20 chiffres)', '')} : </span>
                  <span className="line-through text-muted-foreground">{identifiants[nom]}</span>
                  {' → '}
                  <span className="font-semibold text-foreground">{demandeOuverte.nouvelles_valeurs[nom]}</span>
                </li>
              ),
            )}
          </ul>

          {['envoyee', 'recue', 'documents_demandes'].includes(demandeOuverte.statut) &&
            demandeOuverte.echeance_documents && (
              <p className="text-xs text-foreground">
                Remettez vos justificatifs à la direction de Tej Patta avant le{' '}
                <span className="font-semibold">{date(demandeOuverte.echeance_documents)}</span>. Passé ce délai, la
                demande expire.
              </p>
            )}

          {demandeOuverte.statut === 'code_envoye' && (
            <form onSubmit={saisirCode} className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-foreground" htmlFor="code-modification">
                Code de confirmation reçu de l’équipe
                {demandeOuverte.code_expire_at && ` (valable jusqu’au ${date(demandeOuverte.code_expire_at)})`}
              </label>
              <div className="flex gap-2">
                <input
                  id="code-modification"
                  inputMode="numeric"
                  maxLength={8}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="00000000"
                  className={`${champ} w-40 font-mono tracking-widest text-center`}
                />
                <button
                  type="submit"
                  disabled={isPending || code.length !== 8}
                  className={`${bouton} bg-shop-orange`}
                >
                  {isPending ? '…' : 'Confirmer'}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {MAX_TENTATIVES - demandeOuverte.tentatives_code} tentative(s) restante(s).
              </p>
            </form>
          )}
        </div>
      )}

      {!demandeOuverte && derniereRefusee && (
        <p className="text-xs p-3 rounded-xl bg-destructive/5 text-destructive">
          Votre dernière demande ({date(derniereRefusee.created_at)}) a été refusée
          {derniereRefusee.motif_refus ? ` : ${derniereRefusee.motif_refus}` : '.'}
        </p>
      )}
    </section>
  );
}
