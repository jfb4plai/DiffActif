import { useState } from 'react'
import { lireFiche } from '../lib/lireFiche'
import { nomsDans } from '../lib/ficheAmenag'

/**
 * Import des fiches AménagActif et contrôle des aménagements. Seuls les AU peuvent partir à l'IA, jamais les AR.
 * value = { items: [{ id, type, texte, source, garde }], noms: [], relu: bool }
 */
export default function ImportFiches({ value, onChange, onContexte }) {
  const [lecture, setLecture] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function importer(e, attendu) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setLecture(true)
    setError('')
    setInfo('')
    try {
      const fiche = await lireFiche(file)
      if (fiche.type !== attendu) {
        throw new Error(`Ce PDF est une fiche ${fiche.type === 'eleve' ? 'élève' : 'classe'} : utilisez l'autre bouton.`)
      }
      const noms = [...new Set([...value.noms, ...fiche.noms])]
      const items = [...value.items]
      const ajouter = (type, texte) => {
        if (items.some((i) => i.type === type && i.texte === texte)) return
        items.push({
          id: `${Date.now()}-${items.length}`,
          type,
          texte,
          source: attendu,
          // Un texte qui contient un prénom de la fiche est décoché d'office.
          garde: nomsDans(texte, noms).length === 0,
        })
      }
      fiche.au.forEach((t) => ajouter('AU', t))
      fiche.ar.forEach((t) => ajouter('AR', t))
      onChange({ items, noms, relu: false })
      if (fiche.contexte) onContexte(fiche.contexte)
      setInfo(`Fiche ${attendu === 'eleve' ? 'élève' : 'classe'} lue : ${fiche.au.length} AU, ${fiche.ar.length} AR.${fiche.contexte ? ' Le contexte de classe est copié dans la description ci-dessous.' : ''}`)
    } catch (err) {
      setError(err.message)
    }
    setLecture(false)
  }

  const majItem = (id, champ, v) =>
    onChange({ ...value, relu: false, items: value.items.map((i) => (i.id === id ? { ...i, [champ]: v } : i)) })

  return (
    <div className="card">
      <h2 className="font-semibold text-gray-800 mb-1">Fiches AménagActif (facultatif)</h2>
      <p className="text-base text-gray-600 mb-4">
        Déposez le PDF enregistré depuis AménagActif. Il est lu dans votre navigateur. Les noms, les statuts et les commentaires
        ne sont pas repris. Rien n'est conservé par DiffActif.
      </p>
      <div className="flex flex-wrap gap-3">
        {[['classe', 'Importer la fiche classe'], ['eleve', 'Importer une fiche élève']].map(([type, label]) => (
          <label key={type} className="btn-secondary cursor-pointer text-base focus-within:ring-2 focus-within:ring-jfb-rose">
            {label}
            <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={lecture} onChange={(e) => importer(e, type)} />
          </label>
        ))}
        {value.items.length > 0 && (
          <button type="button" className="text-base underline text-gray-600" onClick={() => { onChange({ items: [], noms: [], relu: false }); setInfo('') }}>
            Retirer les fiches
          </button>
        )}
      </div>
      <p role="status" className="text-base text-gray-700 mt-2">{lecture ? 'Lecture en cours...' : info}</p>
      {error && <p role="alert" className="text-base text-red-700 mt-2">{error}</p>}

      {value.items.length > 0 && (
        <div className="mt-4 space-y-4">
          <p className="text-base text-gray-700">
            Vérifiez chaque ligne cochée. Les aménagements universels peuvent être envoyés à l'IA ; les aménagements
            raisonnables ne le sont jamais, ils vous servent à contrôler vos choix. Retirez tout prénom ou information de santé.
          </p>
          {['AU', 'AR'].map((type) => (
            <fieldset key={type}>
              <legend className="font-semibold text-base text-gray-800 mb-2">
                {type === 'AU' ? 'Aménagements universels (toute la classe)' : 'Aménagements raisonnables'}
              </legend>
              {value.items.filter((i) => i.type === type).map((i) => {
                const trouves = nomsDans(i.texte, value.noms)
                return (
                  <div key={i.id} className="flex items-start gap-2 mb-2">
                    <input type="checkbox" className="w-5 h-5 mt-2" checked={i.garde} aria-label={`Retenir : ${i.texte}`}
                      onChange={(e) => majItem(i.id, 'garde', e.target.checked)} />
                    <div className="flex-1">
                      <textarea className="input resize-y text-base" rows={i.texte.length > 80 ? 3 : 1} value={i.texte}
                        aria-label={`Texte de l'aménagement ${type}`} onChange={(e) => majItem(i.id, 'texte', e.target.value)} />
                      {i.source === 'eleve' && <span className="text-sm text-gray-600">Issu de la fiche élève</span>}
                      {trouves.length > 0 && (
                        <span role="alert" className="block text-sm text-red-700">Contient un prénom ou nom de la fiche : {trouves.join(', ')}</span>
                      )}
                    </div>
                  </div>
                )
              })}
              {!value.items.some((i) => i.type === type) && <p className="text-base text-gray-500">Aucun.</p>}
            </fieldset>
          ))}
          <label className="flex items-start gap-2 text-base font-medium text-gray-800">
            <input type="checkbox" className="w-5 h-5 mt-0.5" checked={value.relu}
              onChange={(e) => onChange({ ...value, relu: e.target.checked })} />
            J'ai relu ces aménagements. Avec l'IA, seuls les aménagements universels cochés sont envoyés (service externe Anthropic).
          </label>
        </div>
      )}
    </div>
  )
}
