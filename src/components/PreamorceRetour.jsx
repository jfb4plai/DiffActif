import { CATEGORIES } from '../lib/singularite'

const LIBELLES = { sait: 'Sait', hesite: 'Hésite', confond: 'Confond', ne_sait_pas: 'Ne sait pas' }

const BTN = 'min-h-[44px] min-w-[44px] rounded-lg border border-jfb-bordure bg-white text-base font-semibold text-gray-800 hover:bg-jfb-subtil focus:outline-none focus:ring-2 focus:ring-jfb-rose'

/** Saisie du retour : élèves présents, puis comptage par notion et par catégorie, note libre facultative. */
export default function PreamorceRetour({ notions, presents, onPresents, comptages, onCompte, notes, onNote }) {
  return (
    <div className="card space-y-4">
      <h2 className="font-semibold text-gray-800">Retour de la classe</h2>
      <div>
        <label className="label text-base" htmlFor="pre-presents">Élèves présents</label>
        <input id="pre-presents" type="number" min="1" inputMode="numeric" className="input text-base w-32"
          value={presents} placeholder="Ex : 22" onChange={e => onPresents(e.target.value)} />
        <p className="text-base text-gray-600 mt-1">
          Comptez à main levée ou sur ardoise ; aucun nom. Ces chiffres orientent chaque proposition de la séquence.
          Pour chaque notion, les quatre nombres doivent faire ce total.
        </p>
      </div>

      {notions.map(n => {
        const c = comptages[n.id] ?? {}
        const somme = CATEGORIES.reduce((s, k) => s + (c[k] ?? 0), 0)
        return (
          <fieldset key={n.id} className="border border-jfb-bordure rounded-xl p-3">
            <legend className="text-base font-semibold text-gray-800 px-1">
              {n.libelle}{n.cle ? ' (notion clé)' : ''}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CATEGORIES.map(k => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <span className="text-base text-gray-800">{LIBELLES[k]}</span>
                  <span className="flex items-center gap-2">
                    <button type="button" className={BTN} aria-label={`Un élève de moins : ${LIBELLES[k]}, ${n.libelle}`}
                      onClick={() => onCompte(n.id, k, -1)}>−</button>
                    <span className="w-10 text-center text-base font-semibold" aria-live="polite">{c[k] ?? 0}</span>
                    <button type="button" className={BTN} aria-label={`Un élève de plus : ${LIBELLES[k]}, ${n.libelle}`}
                      onClick={() => onCompte(n.id, k, 1)}>+</button>
                  </span>
                </div>
              ))}
            </div>
            <p className="text-base text-gray-600 mt-2">
              Total : {somme}{presents ? ` sur ${presents}` : ''}
            </p>
            <label className="label text-base mt-2" htmlFor={`pre-note-${n.id}`}>Note libre (facultatif)</label>
            <textarea id={`pre-note-${n.id}`} rows={2} className="input text-base" value={notes[n.id] ?? ''}
              placeholder="Ex : la confusion vient surtout du mot « sujet » pris au sens de thème"
              onChange={e => onNote(n.id, e.target.value)} />
            <p className="text-base text-gray-600 mt-1">
              Votre observation, envoyée à l'IA avec les chiffres pour orienter les propositions. Pas de nom d'élève, pas d'information médicale.
            </p>
          </fieldset>
        )
      })}
    </div>
  )
}
