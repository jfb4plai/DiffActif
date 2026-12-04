import { useState } from 'react'
import IconePilier from './IconePilier'
import { PILIERS_CUA, BANQUE_CUA, piliersComplets } from '../lib/cua'

/**
 * Parcours sans IA : l'enseignant écrit d'abord au moins une proposition par pilier,
 * puis la banque s'ouvre. value = { representation: [], action_expression: [], engagement: [] }
 */
export default function ParcoursManuel({ value, onChange }) {
  const [saisies, setSaisies] = useState({})
  // Une fois ouverte, la banque le reste : retirer une ligne ne la referme pas.
  const [ouverte, setOuverte] = useState(() => piliersComplets(value))

  function majPilier(id, liste) {
    const suite = { ...value, [id]: liste }
    if (piliersComplets(suite)) setOuverte(true)
    onChange(suite)
  }

  function ajouter(id) {
    const texte = (saisies[id] ?? '').trim()
    if (!texte) return
    majPilier(id, [...value[id], texte])
    setSaisies((prev) => ({ ...prev, [id]: '' }))
  }

  return (
    <div className="space-y-4">
      <p className="text-base text-gray-700">
        Écrivez au moins une proposition par principe. La banque d'idées s'ouvre ensuite pour compléter.
      </p>
      {PILIERS_CUA.map((p) => (
        <fieldset key={p.id} className="card">
          <legend className="font-semibold text-base text-jfb-noir px-1"><IconePilier id={p.id} className="inline w-6 h-6 mr-2" />{p.label}</legend>

          {value[p.id].map((texte, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <input className="input text-base" value={texte} aria-label={`${p.label}, proposition ${i + 1}`}
                onChange={(e) => majPilier(p.id, value[p.id].map((t, j) => (j === i ? e.target.value : t)))} />
              <button type="button" className="btn-secondary text-base" onClick={() => majPilier(p.id, value[p.id].filter((_, j) => j !== i))}>
                Retirer
              </button>
            </div>
          ))}

          <label className="label text-base" htmlFor={`manuel-${p.id}`}>{p.question}</label>
          <div className="flex gap-2">
            <input id={`manuel-${p.id}`} className="input text-base" value={saisies[p.id] ?? ''} placeholder={p.placeholder}
              aria-describedby={`manuel-${p.id}-aide`}
              onChange={(e) => setSaisies((prev) => ({ ...prev, [p.id]: e.target.value }))}
              onKeyDown={(e) => { if (e.key === 'Enter') ajouter(p.id) }} />
            <button type="button" className="btn-secondary text-base whitespace-nowrap" onClick={() => ajouter(p.id)}>Ajouter</button>
          </div>
          <p id={`manuel-${p.id}-aide`} className="text-base text-gray-600 mt-1">{p.aide}</p>

          {ouverte && (
            <details className="mt-3">
              <summary className="cursor-pointer text-base font-medium text-jfb-noir">Banque d'idées (à adapter après ajout)</summary>
              <ul className="mt-2 space-y-2">
                {BANQUE_CUA[p.id].map((idee) => (
                  <li key={idee} className="flex items-start justify-between gap-2 text-base text-gray-700">
                    <span>{idee}</span>
                    <button type="button" className="btn-secondary text-base" disabled={value[p.id].includes(idee)}
                      aria-label={`Ajouter : ${idee}`} onClick={() => majPilier(p.id, [...value[p.id], idee])}>
                      {value[p.id].includes(idee) ? 'Ajoutée' : 'Ajouter'}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </fieldset>
      ))}
    </div>
  )
}
