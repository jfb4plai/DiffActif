import { useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '../lib/apiFetch'
import { extractFile } from '../lib/extractFile'
import { CATEGORIES, verrouPreamorce } from '../lib/singularite'
import PreamorceRetour from './PreamorceRetour'

const ZERO = () => Object.fromEntries(CATEGORIES.map(k => [k, 0]))
const enListe = (t) => t.split(/[\n,]/).map(s => s.trim()).filter(Boolean)

async function appeler(action, context) {
  const res = await apiFetch('/api/generate', { action, context })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'La génération a échoué. Réessayez.')
  let obj
  try { obj = JSON.parse(data.text) } catch { obj = null }
  if (!obj || typeof obj !== 'object') throw new Error("Réponse illisible de l'IA. Réessayez.")
  return obj
}

function Champ({ id, label, aide, children }) {
  return (
    <div>
      <label className="label text-base" htmlFor={id}>{label}</label>
      {children}
      {aide && <p className="text-base text-gray-600 mt-1">{aide}</p>}
    </div>
  )
}

const MODES = { oral: 'Oral', ardoise: 'Ardoise', dessin: 'Dessin', designation: 'Désignation' }

// `bloque` : un prénom ou nom a été repéré dans les saisies (`noms`) ou une génération est en cours (`genere`).
export default function PreamorceCours({ contexte = {}, freins = '', onPret, onModifie, onTextes, noms = [], genere = false }) {
  const [cours, setCours] = useState('')
  const [doutes, setDoutes] = useState(0)
  // PDF plus long que la limite de lecture : reste affiché tant que ce fichier est la source du texte.
  const [coupure, setCoupure] = useState(null)
  const [lecture, setLecture] = useState(false)
  const [notions, setNotions] = useState([])
  const [motsTexte, setMotsTexte] = useState('')
  const [ecart, setEcart] = useState(null)
  const [extrait, setExtrait] = useState(false)
  const [items, setItems] = useState([])
  const [lienMetier, setLienMetier] = useState('')
  const [preamorce, setPreamorce] = useState(false)
  const [presents, setPresents] = useState('')
  const [comptages, setComptages] = useState({})
  const [notes, setNotes] = useState({})
  const [occupe, setOccupe] = useState('')
  const [erreur, setErreur] = useState('')

  const cb = useRef({})
  cb.current = { onPret, onModifie, onTextes }
  const modifie = () => cb.current.onModifie?.()

  // Textes saisis ou édités ici : exposés à la page pour le contrôle des noms d'élèves.
  useEffect(() => {
    cb.current.onTextes?.([
      cours, motsTexte, lienMetier, ...notions.map(n => n.libelle),
      ...items.flatMap(it => [it.consigne_orale, it.mode_reponse, it.attendu, it.erreurs_typiques, it.version_visuelle]),
    ])
  }, [cours, motsTexte, lienMetier, notions, items])
  const stop = noms.length > 0

  const motsObstacles = useMemo(() => enListe(motsTexte), [motsTexte])
  const nPresents = /^\d+$/.test(presents.trim()) ? Number(presents.trim()) : NaN
  const verrou = useMemo(() => {
    const compl = Object.fromEntries(notions.map(n => [n.id, { ...ZERO(), ...comptages[n.id] }]))
    return verrouPreamorce(notions, compl, nPresents)
  }, [notions, comptages, nPresents])

  // Le verrou n'est satisfait qu'une fois la préamorce générée.
  useEffect(() => {
    if (preamorce && notions.length > 0 && verrou.ok) {
      cb.current.onPret?.({
        cours, notions, motsObstacles,
        comptages: Object.fromEntries(notions.map(n => [n.id, { ...ZERO(), ...comptages[n.id] }])),
        presents: nPresents, notes,
      })
    } else cb.current.onPret?.(null)
  }, [preamorce, cours, notions, motsObstacles, comptages, nPresents, notes, verrou])

  const lireFichier = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErreur(''); setLecture(true)
    try {
      const r = await extractFile(f)
      setCours(r.text ?? ''); setDoutes(r.hasDoutes ? r.nbDoutes : 0)
      setCoupure(r.pageWarning ?? null)
      modifie()
    } catch (err) { setErreur(err.message || 'Lecture du fichier impossible.') }
    setLecture(false)
  }

  const extraire = async () => {
    const existant = items.length > 0 || Object.keys(comptages).length > 0 || Object.values(notes).some(Boolean)
    if (existant && !window.confirm("Relancer l'extraction efface la préamorce, les comptages et les notes déjà saisis. Continuer ?")) return
    if (!cours.trim()) { setErreur("Le texte du cours est vide : collez-le ou déposez un fichier."); return }
    setErreur(''); setOccupe('extraire')
    try {
      const r = await appeler('cua_extraire', {
        cours, niveau: contexte.niveau, type_enseignement: contexte.type_enseignement, matiere: contexte.matiere,
      })
      const liste = Array.isArray(r.notions) ? r.notions.filter(n => n && n.id && n.libelle) : []
      setNotions(liste.map(n => ({ id: String(n.id), libelle: n.libelle, cle: Boolean(n.cle), prerequis_implicite: n.prerequis_implicite ?? null })))
      setMotsTexte((Array.isArray(r.mots_obstacles) ? r.mots_obstacles : []).join('\n'))
      setEcart(r.ecart_niveau?.signale ? r.ecart_niveau : null)
      setExtrait(true)
      setItems([]); setLienMetier(''); setPreamorce(false); setComptages({}); setNotes({})
      modifie()
    } catch (err) { setErreur(err.message || 'Extraction impossible.') }
    setOccupe('')
  }

  const generer = async () => {
    setErreur(''); setOccupe('preamorce')
    try {
      const r = await appeler('cua_preamorce', {
        notions, mots_obstacles: motsObstacles, profils: contexte.profils ?? [], freins, description: contexte.description ?? '',
        niveau: contexte.niveau, type_enseignement: contexte.type_enseignement, matiere: contexte.matiere, objectif: contexte.objectif,
      })
      if (!Array.isArray(r.items) || r.items.length === 0) throw new Error('Aucun item reçu. Réessayez.')
      setItems(r.items.map(i => ({
        notion_id: i.notion_id, consigne_orale: i.consigne_orale ?? '', mode_reponse: MODES[i.mode_reponse] ?? i.mode_reponse ?? '',
        attendu: i.attendu ?? '', erreurs_typiques: enTexte(i.erreurs_typiques), version_visuelle: i.version_visuelle ?? '',
      })))
      setLienMetier(typeof r.item_lien_metier === 'string' ? r.item_lien_metier : (r.item_lien_metier ? JSON.stringify(r.item_lien_metier) : ''))
      setPreamorce(true)
      modifie()
    } catch (err) { setErreur(err.message || 'Génération impossible.') }
    setOccupe('')
  }

  const majNotion = (id, champ, v) => { setNotions(p => p.map(n => n.id === id ? { ...n, [champ]: v } : n)); modifie() }
  const majItem = (idx, champ, v) => { setItems(p => p.map((it, i) => i === idx ? { ...it, [champ]: v } : it)); modifie() }
  const compter = (id, k, d) => {
    setComptages(p => {
      const c = { ...ZERO(), ...p[id] }
      c[k] = Math.max(0, c[k] + d)
      return { ...p, [id]: c }
    })
    modifie()
  }
  const nomNotion = (id) => notions.find(n => n.id === id)?.libelle ?? id

  return (
    <fieldset disabled={Boolean(genere)} className="space-y-6 border-0 p-0 m-0 min-w-0">
      {stop && (
        <p role="alert" className="text-base text-red-700 rounded-xl border border-red-300 px-3 py-2">
          Retirez de vos saisies ce prénom ou nom avant d'envoyer quoi que ce soit à l'IA : {noms.join(', ')}
        </p>
      )}
      <div className="card space-y-4">
        <h2 className="font-semibold text-gray-800">1. Votre cours</h2>
        <Champ id="pre-fichier" label="Fichier du cours (PDF, Word ou image)"
          aide="Les PDF et images passent par un service de lecture de texte ; le texte n'est envoyé à l'IA pour extraire les notions que lorsque vous cliquez sur le bouton. Les fichiers Word sont lus dans votre navigateur. Le fichier n'est pas conservé ; le texte du cours est enregistré avec la séquence seulement si vous la sauvegardez.">
          <input id="pre-fichier" type="file" disabled={lecture} className="text-base"
            accept=".pdf,.docx,.jpg,.jpeg,.png,.webp" onChange={lireFichier} />
        </Champ>
        {coupure && (
          <p role="alert" className="text-base rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-gray-800">
            <strong>PDF de {coupure.total} pages : seules les {coupure.extracted} premières ont été lues.</strong>{' '}
            Collez la suite à la fin du texte ci-dessous, ou faites une séquence par partie.
          </p>
        )}
        {doutes > 0 && (
          <p className="text-base rounded-xl border border-jfb-rose px-3 py-2 text-gray-800">
            {doutes} passage(s) douteux dans la lecture. Relisez le texte ci-dessous et corrigez-le avant d'extraire.
          </p>
        )}
        <Champ id="pre-cours" label="Texte du cours"
          aide="Collez ou corrigez le passage à enseigner. Pas de nom d'élève. Seuls les mots que vous gardez ici partent à l'IA.">
          <textarea id="pre-cours" rows={8} className="input text-base" value={cours}
            placeholder="Ex : Le sujet du verbe commande l'accord. Dans « Les élèves chantent », le sujet est « les élèves »."
            onChange={e => { setCours(e.target.value); setDoutes(0); modifie() }} />
        </Champ>
        <button type="button" className="btn-primary text-base min-h-[44px]" disabled={stop || occupe !== '' || lecture} onClick={extraire}>
          {occupe === 'extraire' ? 'Extraction en cours…' : 'Extraire les notions'}
        </button>
      </div>

      {erreur && <p role="alert" className="text-base text-red-700 rounded-xl border border-red-300 px-3 py-2">{erreur}</p>}

      {extrait && notions.length === 0 && (
        <p role="alert" className="text-base text-red-700 rounded-xl border border-red-300 px-3 py-2">
          Aucune notion n'a pu être extraite. Vérifiez ou complétez le texte du cours, puis recommencez.
        </p>
      )}

      {notions.length > 0 && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-800">2. Notions proposées : à corriger</h2>
          {ecart && (
            <p className="text-base rounded-xl border border-jfb-rose px-3 py-2 text-gray-800">
              Écart de niveau signalé : {ecart.detail}
            </p>
          )}
          {notions.map((n, i) => (
            <div key={n.id} className="border border-jfb-bordure rounded-xl p-3">
              <Champ id={`pre-notion-${n.id}`} label={`Notion ${i + 1}`}
                aide="Formulez-la comme vous la dites en classe. Cochez « clé » si la suite du cours en dépend : un comptage sera alors exigé.">
                <input id={`pre-notion-${n.id}`} className="input text-base" value={n.libelle}
                  placeholder="Ex : repérer le sujet du verbe" onChange={e => majNotion(n.id, 'libelle', e.target.value)} />
              </Champ>
              <label className="flex items-center gap-2 text-base mt-2 min-h-[44px]">
                <input type="checkbox" className="w-5 h-5" checked={n.cle} onChange={e => majNotion(n.id, 'cle', e.target.checked)} />
                Notion clé
              </label>
              {n.prerequis_implicite && <p className="text-base text-gray-600">Prérequis implicite repéré : {n.prerequis_implicite}</p>}
            </div>
          ))}
          <Champ id="pre-mots" label="Mots-obstacles"
            aide="Mots du cours que des élèves peuvent ne pas comprendre. Un par ligne ou séparés par des virgules. Ils orientent les consignes proposées.">
            <textarea id="pre-mots" rows={3} className="input text-base" value={motsTexte}
              placeholder={'Ex : subordonnée\nantécédent'}
              onChange={e => { setMotsTexte(e.target.value); modifie() }} />
          </Champ>
          <button type="button" className="btn-primary text-base min-h-[44px]" disabled={stop || occupe !== '' || notions.some(n => !n.libelle.trim())} onClick={generer}>
            {occupe === 'preamorce' ? 'Génération en cours…' : 'Générer la préamorce'}
          </button>
        </div>
      )}

      {preamorce && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-800">3. Préamorce : à ajuster avec vos mots</h2>
          <p className="text-base text-gray-600">Proposition de l'IA, à relire. Modifiez chaque champ pour qu'il sonne comme votre classe.</p>
          {items.map((it, i) => (
            <div key={i} className="border border-jfb-bordure rounded-xl p-3 space-y-3">
              <p className="text-base font-semibold text-gray-800">{nomNotion(it.notion_id)}</p>
              {[
                ['consigne_orale', 'Consigne orale', 'Ex : Montre-moi sur ton ardoise le sujet de cette phrase.', 'Dite à voix haute, sans écrit. Adaptez au ton de votre classe.', 2],
                ['mode_reponse', 'Mode de réponse', 'Ex : ardoise, pouce levé, désigner au tableau', "Comment l'élève répond sans rédiger : à voix haute, sur ardoise, par un dessin ou en désignant.", 1],
                ['attendu', 'Réponse attendue', 'Ex : « les élèves »', 'Sert à classer vite les réponses : sait, hésite, confond.', 1],
                ['erreurs_typiques', 'Erreurs typiques', 'Ex : prend le dernier mot de la phrase', 'Aide à reconnaître « confond ». Une par ligne.', 2],
                ['version_visuelle', 'Version visuelle', 'Ex : phrase écrite au tableau, sujet à entourer', 'Pour les élèves qui ne suivent pas à l\'oral.', 2],
              ].map(([champ, label, ph, aide, rows]) => (
                <Champ key={champ} id={`pre-item-${i}-${champ}`} label={label} aide={aide}>
                  <textarea id={`pre-item-${i}-${champ}`} rows={rows} className="input text-base" value={it[champ]}
                    placeholder={ph} onChange={e => majItem(i, champ, e.target.value)} />
                </Champ>
              ))}
            </div>
          ))}
          {lienMetier.trim() && (
            <div className="border border-jfb-bordure rounded-xl p-3">
              <Champ id="pre-lien-metier" label="Item lié au métier ou à la vie courante"
                aide="Proposition de l'IA : reliez-la à ce que vos élèves vivent vraiment. Pas de nom d'élève.">
                <textarea id="pre-lien-metier" rows={2} className="input text-base" value={lienMetier}
                  placeholder="Ex : Sur un bon de commande, quel mot est le sujet de « Le client paie » ?"
                  onChange={e => { setLienMetier(e.target.value); modifie() }} />
              </Champ>
            </div>
          )}
        </div>
      )}

      {preamorce && (
        <PreamorceRetour notions={notions} presents={presents}
          onPresents={v => { setPresents(v); modifie() }}
          comptages={comptages} onCompte={compter}
          notes={notes} onNote={(id, v) => { setNotes(p => ({ ...p, [id]: v })); modifie() }} />
      )}

      {preamorce && !verrou.ok && (
        <div role="status" className="text-base rounded-xl border border-jfb-rose px-3 py-2 text-gray-800">
          <p className="font-semibold">À compléter avant de continuer :</p>
          <ul className="list-disc pl-5">
            {verrou.erreurs.map(e => <li key={e}>{e}</li>)}
          </ul>
        </div>
      )}
      {preamorce && verrou.ok && (
        <p role="status" className="text-base rounded-xl border border-jfb-bordure px-3 py-2 text-gray-800">
          Retour complet : les chiffres sont pris en compte.
        </p>
      )}
    </fieldset>
  )
}

// erreurs_typiques arrive en tableau ; édité comme texte, une par ligne.
function enTexte(v) {
  return Array.isArray(v) ? v.join('\n') : (typeof v === 'string' ? v : '')
}
