"use client";

import { useState, useTransition } from "react";
import { envoyerNoteGros } from "@/actions/actionFeedbackClient";

export function FormulaireNote() {
  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const soumettre = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnvoye(false);
    if (!sujet.trim() || !message.trim()) return setErreur("Le sujet et le message sont requis.");

    startTransition(async () => {
      try {
        const r = await envoyerNoteGros(sujet, message);
        if (!r.ok) return setErreur(r.message);
        setSujet("");
        setMessage("");
        setEnvoye(true);
      } catch (err) {
        setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-3">
      <input
        value={sujet}
        onChange={(e) => setSujet(e.target.value)}
        placeholder="Sujet"
        className="px-3 py-2 border border-border rounded-xl bg-background text-sm"
      />
      <textarea
        rows={4}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Votre note ou commentaire"
        className="px-3 py-2 border border-border rounded-xl bg-background text-sm resize-none"
      />
      {erreur && <p className="text-sm text-red-500">{erreur}</p>}
      {envoye && <p className="text-sm text-green-600">Votre note a été transmise à l'équipe.</p>}
      <button
        type="submit"
        disabled={pending}
        className="self-start px-5 py-2.5 bg-shop-orange text-white font-bold text-sm rounded-xl disabled:opacity-50"
      >
        {pending ? "Envoi…" : "Envoyer"}
      </button>
    </form>
  );
}