'use client';

import { useState, useTransition } from 'react';
import { enregistrerParametresAction } from '@/actions/actionParametres';
import type { Champ, Section, ValeurParametre } from '@/lib-admin/parametres';

const saisie = 'w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-xs';

function ChampParametre({ champ, valeur }: { champ: Champ; valeur: ValeurParametre | undefined }) {
  if (champ.type === 'boolean') {
    return (
      <label className="flex items-start gap-2 text-xs sm:col-span-2">
        <input type="checkbox" name={champ.cle} value="true" defaultChecked={valeur === true} className="mt-0.5" />
        <span className="flex flex-col">
          <span className="font-semibold text-foreground">{champ.label}</span>
          {champ.aide && <span className="text-[11px] text-muted-foreground">{champ.aide}</span>}
        </span>
      </label>
    );
  }

  return (
    <div className={`flex flex-col gap-1 ${champ.type === 'texte' ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={champ.cle} className="text-xs font-semibold text-foreground">
        {champ.label}
        {champ.type === 'nombre' && ` (${champ.unite})`}
      </label>
      <input
        id={champ.cle}
        name={champ.cle}
        type="text"
        inputMode={champ.type === 'nombre' ? 'decimal' : undefined}
        maxLength={champ.type === 'texte' ? champ.maxLength : undefined}
        required={champ.type === 'nombre'}
        defaultValue={valeur === undefined ? '' : String(valeur)}
        className={saisie}
      />
      {champ.aide && <span className="text-[11px] text-muted-foreground">{champ.aide}</span>}
    </div>
  );
}

export function ParametresForm({ section, valeurs }: { section: Section; valeurs: Record<string, ValeurParametre> }) {
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // onSubmit plutôt que action : la saisie est conservée en cas d'erreur
  const enregistrer = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const res = await enregistrerParametresAction(section.id, formData);
      setMessage(res.error ? { ok: false, texte: res.error } : { ok: true, texte: 'Enregistré.' });
    });
  };

  return (
    <form
      onSubmit={enregistrer}
      onChange={() => setMessage(null)}
      aria-labelledby={`titre-${section.id}`}
      className="flex flex-col gap-4 p-5 bg-background border border-border rounded-2xl"
    >
      <div>
        <h2 id={`titre-${section.id}`} className="text-sm font-bold text-foreground">{section.titre}</h2>
        {section.description && <p className="text-[11px] text-muted-foreground mt-1">{section.description}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {section.champs.map((champ) => (
          <ChampParametre key={champ.cle} champ={champ} valeur={valeurs[champ.cle]} />
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="px-4 py-2 bg-shop-orange text-white text-xs font-bold rounded-lg disabled:opacity-50"
        >
          {isPending ? 'Enregistrement...' : 'Enregistrer'}
        </button>
        {message && (
          <span role="status" className={`text-xs ${message.ok ? 'text-green-600' : 'text-destructive'}`}>
            {message.texte}
          </span>
        )}
      </div>
    </form>
  );
}
