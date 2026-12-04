import { useState } from 'react'
import { PILIERS_CUA, lignes } from '../lib/cua'
import { exportFicheClasseDocx } from '../lib/exportDocx'

/**
 * Fiche classe : une tâche commune, des choix, les mêmes critères.
 * Préremplie avec ce que l'enseignant a retenu ; il la reformule avant l'export.
 * Aucun appel IA, aucun aménagement raisonnable.
 */
export default function FicheClasse({ titre, tacheInitiale, criteresInitiaux, choixInitiaux, nomsInterdits }) {
  const [tache, setTache] = useState(tacheInitiale)
  const [criteres, setCriteres] = useState(criteresInitiaux)
  const [choix, setChoix] = useState(() =>
    Object.fromEntries(PILIERS_CUA.map((p) => [p.id, (choixInitiaux[p.id] ?? []).join('\n')])))
  const [relue, setRelue] = useState(false)
  const [exporting, setExporting] = useState(false)

  const modifier = (setter) => (valeur) => { setter(valeur); setRelue(false) }
  const trouves = nomsInterdits([tache, criteres, ...Object.values(choix)].join(' \n '))
  const pret = relue && tache.trim() && lignes(criteres).length > 0 && trouves.length === 0

  async function exporter() {
    setExporting(true)
    await exportFicheClasseDocx({
      titre,
      tache,
      criteres: lignes(criteres),
      choix: PILIERS_CUA.map((p) => ({ titre: p.classe, lignes: lignes(choix[p.id]) })).filter((c) => c.lignes.length),
    })
    setExporting(false)
  }

  const champ = (id, label, valeur, onChange, placeholder, aide) => (
    <div>
      <label className="label text-base" htmlFor={id}>{label}</label>
      <textarea id={id} className="input resize-y text-base" rows={3} value={valeur} placeholder={placeholder}
        aria-describedby={`${id}-aide`} onChange={(e) => onChange(e.target.value)} />
      <p id={`${id}-aide`} className="text-base text-gray-600 mt-1">{aide}</p>
    </div>
  )

  return (
    <div className="card space-y-4">
      <h2 className="font-semibold text-gray-800 text-lg">Fiche classe</h2>
      <p className="text-base text-gray-700">
        Document à projeter ou à distribuer. Reformulez avec les mots que vous employez en classe.
      </p>
      {champ('fiche-tache', 'La tâche pour toute la classe', tache, modifier(setTache),
        'Ex : Expliquer pourquoi la glace flotte', 'La même pour tous. Elle ouvre la fiche.')}
      {PILIERS_CUA.map((p) => (
        <div key={p.id}>
          {champ(`fiche-${p.id}`, `${p.classe} (un choix par ligne)`, choix[p.id],
            modifier((v) => setChoix((prev) => ({ ...prev, [p.id]: v }))),
            'Ex : J\'écoute l\'explication ou je lis le schéma',
            'Chaque ligne devient une case que l\'élève peut cocher. Laissez vide pour ne pas afficher la rubrique.')}
        </div>
      ))}
      {champ('fiche-criteres', 'Ce qui montre que c\'est réussi (un critère par ligne)', criteres, modifier(setCriteres),
        'Ex : J\'utilise le mot « densité » correctement', 'Ces critères valent pour tous les choix.')}

      {trouves.length > 0 && (
        <p role="alert" className="text-base text-red-700">Retirez ce prénom ou nom présent dans la fiche importée : {trouves.join(', ')}</p>
      )}
      <label className="flex items-start gap-2 text-base font-medium text-gray-800">
        <input type="checkbox" className="w-5 h-5 mt-0.5" checked={relue} onChange={(e) => setRelue(e.target.checked)} />
        J'ai relu la fiche : elle ne contient ni nom d'élève ni aménagement individuel.
      </label>
      <button type="button" className="btn-secondary text-base" disabled={!pret || exporting} onClick={exporter}>
        {exporting ? 'Export...' : 'Télécharger la fiche classe (Word)'}
      </button>
    </div>
  )
}
