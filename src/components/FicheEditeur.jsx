/**
 * Fiche proposée par l'IA : chaque texte est modifiable, chaque élément peut être retiré.
 * Les listes se saisissent une ligne par élément ; le nettoyage a lieu à l'export.
 */
import { tailleImage } from '../lib/support'
import { IMAGE_MAX_OCTETS } from '../lib/supportEdition'

const remplacer = (liste, i, v) => liste.map((x, j) => (j === i ? v : x))
const sans = (liste, i) => liste.filter((_, j) => j !== i)
const enLignes = (t) => t.split('\n')

function Champ({ id, label, aide, children }) {
  return (
    <div>
      <label className="label text-base" htmlFor={id}>{label}</label>
      {children}
      {aide && <p id={`${id}-aide`} className="text-base text-gray-600 mt-1">{aide}</p>}
    </div>
  )
}

function Zone({ id, label, aide, valeur, onChange, placeholder, rows = 2 }) {
  return (
    <Champ id={id} label={label} aide={aide}>
      <textarea id={id} rows={rows} className="input resize-y text-base" value={valeur} placeholder={placeholder}
        aria-describedby={aide ? `${id}-aide` : undefined} onChange={(e) => onChange(e.target.value)} />
    </Champ>
  )
}

const Retirer = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="text-base text-red-700 underline min-h-[44px]">{children}</button>
)

const NOMS_BLOC = { paragraphe: 'Texte', puces: 'Idées à lire', banque: 'Mots à utiliser', lignes: 'Lignes pour écrire', cases: 'Cases à cocher', tableau: 'Tableau' }

function Consigne({ id, consigne, onChange }) {
  return (
    <div className="grid gap-3 md:grid-cols-[12rem_1fr]">
      <Champ id={`${id}-verbe`} label="Verbe de la consigne" aide="Un seul verbe d'action, imprimé en gras.">
        <input id={`${id}-verbe`} className="input text-base" value={consigne.verbe} placeholder="Ex : Entoure"
          onChange={(e) => onChange({ ...consigne, verbe: e.target.value })} />
      </Champ>
      <Champ id={`${id}-texte`} label="Suite de la consigne" aide="Une seule action, phrase courte.">
        <input id={`${id}-texte`} className="input text-base" value={consigne.texte} placeholder="Ex : le noyau sur le schéma."
          onChange={(e) => onChange({ ...consigne, texte: e.target.value })} />
      </Champ>
    </div>
  )
}

function Bloc({ id, bloc, onChange, onRetirer }) {
  const liste = bloc.type === 'puces' || bloc.type === 'cases' || bloc.type === 'banque' || bloc.type === 'tableau'
  return (
    <div className="border border-jfb-bordure rounded-lg p-3 space-y-2">
      <p className="text-base font-semibold text-gray-800">{NOMS_BLOC[bloc.type] ?? bloc.type}</p>
      {(bloc.type === 'paragraphe' || bloc.type === 'lignes') && (
        <Zone id={`${id}-texte`} label={bloc.type === 'lignes' ? 'Amorce (facultative)' : 'Texte'} valeur={bloc.texte}
          placeholder="Ex : La racine sert à" aide="Les mots entre ** ** sont imprimés en gras."
          onChange={(v) => onChange({ ...bloc, texte: v })} />
      )}
      {liste && (
        <Zone id={`${id}-items`} rows={Math.min(8, bloc.items.length + 1)}
          label={bloc.type === 'tableau' ? 'Intitulés des lignes, un par ligne' : 'Un élément par ligne'}
          valeur={bloc.items.join('\n')} placeholder={'Ex : racine\ntige'}
          aide={bloc.type === 'tableau' ? "Vérifiez qu'aucun intitulé ne donne la réponse." : 'Les mots entre ** ** sont imprimés en gras.'}
          onChange={(v) => onChange({ ...bloc, items: enLignes(v) })} />
      )}
      {bloc.type === 'tableau' && (
        <Zone id={`${id}-colonnes`} label="Intitulés des colonnes, un par ligne" valeur={bloc.colonnes.join('\n')} placeholder={'Ex : oui\nnon'}
          aide="Deux ou trois colonnes restent lisibles." onChange={(v) => onChange({ ...bloc, colonnes: enLignes(v) })} />
      )}
      {bloc.type === 'lignes' && (
        <Champ id={`${id}-nombre`} label="Nombre de lignes" aide="Espace réservé à la réponse de l'élève.">
          <input id={`${id}-nombre`} type="number" min={1} max={20} className="input w-28 text-base" value={bloc.nombre || 1}
            onChange={(e) => onChange({ ...bloc, nombre: Math.min(20, Math.max(1, Number(e.target.value) || 1)) })} />
        </Champ>
      )}
      <Retirer onClick={onRetirer}>Retirer ce bloc</Retirer>
    </div>
  )
}

async function lireImage(fichier) {
  if (!['image/png', 'image/jpeg'].includes(fichier.type)) throw new Error('Image au format PNG ou JPEG uniquement.')
  if (fichier.size > IMAGE_MAX_OCTETS) throw new Error('Image de plus de 1 Mo : réduisez-la avant de l\'ajouter.')
  const url = await new Promise((ok, ko) => {
    const lecteur = new FileReader()
    lecteur.onload = () => ok(lecteur.result)
    lecteur.onerror = () => ko(new Error("Lecture de l'image impossible."))
    lecteur.readAsDataURL(fichier)
  })
  const { width, height } = await createImageBitmap(fichier)
  return { data: url.split(',')[1], type: fichier.type === 'image/png' ? 'png' : 'jpg', largeur: width, hauteur: height }
}

function Activite({ n, activite, onChange, onRetirer, onErreur }) {
  const id = `act-${n}`
  const maj = (champ, v) => onChange({ ...activite, [champ]: v })
  const image = activite.image
  return (
    <fieldset className="card space-y-3 min-w-0">
      <legend className="font-semibold text-base text-gray-800 px-1">Activité {n + 1}</legend>
      <Champ id={`${id}-titre`} label="Titre" aide="Titre court, dit à l'élève.">
        <input id={`${id}-titre`} className="input text-base" value={activite.titre} placeholder="Ex : Je légende la cellule"
          onChange={(e) => maj('titre', e.target.value)} />
      </Champ>
      {activite.consignes.map((c, i) => (
        <div key={i}>
          <Consigne id={`${id}-c${i}`} consigne={c} onChange={(v) => maj('consignes', remplacer(activite.consignes, i, v))} />
          {activite.consignes.length > 1 && <Retirer onClick={() => maj('consignes', sans(activite.consignes, i))}>Retirer cette consigne</Retirer>}
        </div>
      ))}
      {activite.blocs.map((b, i) => (
        <Bloc key={i} id={`${id}-b${i}`} bloc={b} onChange={(v) => maj('blocs', remplacer(activite.blocs, i, v))}
          onRetirer={() => maj('blocs', sans(activite.blocs, i))} />
      ))}
      <Champ id={`${id}-image`} label="Image de l'activité (facultative)"
        aide="Votre schéma ou photo, PNG ou JPEG, 1 Mo au plus. Elle reste sur la page de la consigne. Elle n'est pas envoyée à l'IA. Vérifiez vos droits d'usage.">
        <input id={`${id}-image`} type="file" accept="image/png,image/jpeg" className="text-base"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try { maj('image', await lireImage(f)); onErreur('') } catch (err) { onErreur(err.message) }
          }} />
      </Champ>
      {image && (
        <div>
          <img src={`data:image/${image.type === 'png' ? 'png' : 'jpeg'};base64,${image.data}`} alt={`Image de l'activité ${n + 1}`}
            style={{ maxWidth: '100%', width: tailleImage(image).width }} />
          <Retirer onClick={() => maj('image', undefined)}>Retirer l'image</Retirer>
        </div>
      )}
      <Retirer onClick={onRetirer}>Retirer cette activité</Retirer>
    </fieldset>
  )
}

function Partie({ n, partie, onChange, onRetirer }) {
  const id = `ver-${n}`
  const maj = (champ, v) => onChange({ ...partie, [champ]: v })
  const majQuestion = (i, q) => maj('questions', remplacer(partie.questions, i, q))
  return (
    <fieldset className="card space-y-3 min-w-0">
      <legend className="font-semibold text-base text-gray-800 px-1">Vérification, partie {n + 1}</legend>
      <Champ id={`${id}-titre`} label="Titre" aide="Dit à l'élève.">
        <input id={`${id}-titre`} className="input text-base" value={partie.titre} placeholder="Ex : Je retiens"
          onChange={(e) => maj('titre', e.target.value)} />
      </Champ>
      <Consigne id={`${id}-c`} consigne={partie.consigne} onChange={(v) => maj('consigne', v)} />
      {partie.questions.map((q, i) => (
        <div key={i} className="border border-jfb-bordure rounded-lg p-3 space-y-2">
          <Zone id={`${id}-q${i}`} label={`Question ${i + 1}`} valeur={q.enonce} placeholder="Ex : Où se trouve l'ADN ?"
            aide="Phrase courte, une seule chose demandée." onChange={(v) => majQuestion(i, { ...q, enonce: v })} />
          {q.type === 'choix' && (
            <Zone id={`${id}-q${i}-o`} label="Réponses proposées, une par ligne" valeur={q.options.join('\n')} rows={4}
              placeholder={'Ex : dans le noyau\ndans la paroi'} aide="Au moins deux, une seule juste."
              onChange={(v) => majQuestion(i, { ...q, options: enLignes(v) })} />
          )}
          {q.type === 'tableau' && (
            <>
              <Zone id={`${id}-q${i}-l`} label="Intitulés des lignes, un par ligne" valeur={q.lignes.join('\n')} rows={4}
                placeholder={'Ex : noyau\nparoi'} aide="Vérifiez qu'aucun intitulé ne donne la réponse." onChange={(v) => majQuestion(i, { ...q, lignes: enLignes(v) })} />
              <Zone id={`${id}-q${i}-c`} label="Intitulés des colonnes, un par ligne" valeur={q.colonnes.join('\n')}
                placeholder={'Ex : oui\nnon'} aide="Deux ou trois colonnes restent lisibles." onChange={(v) => majQuestion(i, { ...q, colonnes: enLignes(v) })} />
            </>
          )}
          <Retirer onClick={() => onChange({ ...partie, questions: sans(partie.questions, i), reponses: sans(partie.reponses, i) })}>Retirer cette question</Retirer>
        </div>
      ))}
      <Zone id={`${id}-reponses`} label="Réponses attendues, une par question (version enseignant)" valeur={partie.reponses.join('\n')} rows={3}
        placeholder="Ex : dans le noyau" aide="N'apparaissent jamais sur la fiche élève." onChange={(v) => maj('reponses', enLignes(v))} />
      <Zone id={`${id}-remediation`} label="Si l'élève se trompe (version enseignant)" valeur={partie.remediation}
        placeholder="Ex : reprendre le schéma et montrer le noyau" aide="Votre piste, avec vos mots." onChange={(v) => maj('remediation', v)} />
      <Retirer onClick={onRetirer}>Retirer cette partie</Retirer>
    </fieldset>
  )
}

export default function FicheEditeur({ fiche, verification, onChange, onErreur }) {
  const majActivites = (activites) => onChange({ fiche: { ...fiche, activites }, verification })
  const majParties = (parties) => onChange({ fiche, verification: { ...verification, parties } })
  return (
    <div className="space-y-4">
      {fiche.activites.map((a, i) => (
        <Activite key={`${fiche.activites.length}-${i}`} n={i} activite={a} onErreur={onErreur}
          onChange={(v) => majActivites(remplacer(fiche.activites, i, v))} onRetirer={() => majActivites(sans(fiche.activites, i))} />
      ))}
      {verification?.parties.map((p, i) => (
        <Partie key={`${verification.parties.length}-${i}`} n={i} partie={p}
          onChange={(v) => majParties(remplacer(verification.parties, i, v))} onRetirer={() => majParties(sans(verification.parties, i))} />
      ))}
    </div>
  )
}
