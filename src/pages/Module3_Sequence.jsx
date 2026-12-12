import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { PROFILS, NIVEAUX, TYPES_ENSEIGNEMENT, PRINCIPES_CUA } from '../lib/constants'
import { exportSequenceDocx } from '../lib/exportDocx'
import { apiFetch } from '../lib/apiFetch'
import ImportFiches from '../components/ImportFiches'
import IconePilier from '../components/IconePilier'
import ParcoursManuel from '../components/ParcoursManuel'
import PreamorceCours from '../components/PreamorceCours'
import FicheClasse from '../components/FicheClasse'
import { PILIERS_CUA, assemblerSequence, avecCriteres, lignes, piliersComplets } from '../lib/cua'
import { contradictions, nomsDans, normaliser } from '../lib/ficheAmenag'
import { genererSingulier } from '../lib/boucleSingularite'
import { genererSequence } from '../lib/boucleSequence'
import { LIBELLES_BLOOM, repereCua30 } from '../lib/cua30'
import { niveauVise } from '../lib/supportEdition'
import { champsPreamorce, ligneAncrage, MESSAGE_ECHEC, MESSAGE_ECHEC_TECHNIQUE } from '../lib/preamorceContexte'

const NOMS_PILIERS = Object.fromEntries(PRINCIPES_CUA.map(p => [p.id, p.label]))

const CHAMPS_CONTEXTE = [
  { id: 'effectif', label: 'Effectif et organisation', placeholder: 'Ex : 18 élèves, en îlots de 4, co-enseignement le mardi',
    aide: 'Détermine les modalités proposées (individuel, binôme, groupes, ateliers).' },
  { id: 'materiel', label: 'Matériel disponible', placeholder: 'Ex : 1 TBI, 6 tablettes, jetons, pas de wifi pour les élèves',
    aide: "L'IA ne doit proposer aucun autre matériel que celui-ci (hors papier et tableau). Écrivez « aucun numérique » si c'est le cas." },
  { id: 'description', label: 'Description de la classe', placeholder: "Ex : acquis fragiles sur la subordination ; bon climat à l'oral ; le travail en binôme fonctionne",
    aide: 'Vos mots orientent les propositions. Pas de nom, de prénom ni d\'information médicale.' },
]

// Facultatif : absent de la liste des champs obligatoires (CHAMPS_CONTEXTE).
const CHAMP_FREINS = {
  id: 'freins', label: "Freins d'accrochage observés (facultatif)",
  placeholder: 'Ex : peu de lien visible avec les cours d\'atelier ; deux élèves allophones débutants en français',
  aide: 'Orientent la préamorce (un item sur le lien avec le métier) et les propositions d\'engagement. Pas de nom ni d\'information médicale.',
}

const VIDE = { representation: [], action_expression: [], engagement: [] }

export default function Module3_Sequence() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    titre:            '',
    matiere:          profile?.matiere ?? '',
    niveau:           profile?.niveau_enseignement ?? '',
    type_enseignement: profile?.type_enseignement ?? '',
    objectif:         '',
    nb_seances:       '4',
    duree_seance:     '50',
    profils:          [],
    effectif:         '',
    materiel:         '',
    description:      '',
    freins:           '',
    tache:            '',
    criteres:         '',
  })
  const [mode, setMode]       = useState('ia')
  const [manuel, setManuel]   = useState(VIDE)
  const [arVerifies, setArVerifies] = useState(false)
  // Choix figés au moment de construire la séquence : ils préremplissent la fiche classe.
  const [fiche, setFiche]     = useState(null)
  const [fiches, setFiches]             = useState({ items: [], noms: [], relu: false })
  const [arbitrages, setArbitrages]     = useState({})
  const [questions, setQuestions]       = useState(null)
  const [reponses, setReponses]         = useState([])
  const [propositions, setPropositions] = useState(null)
  // Données de la préamorce comptée (null tant que le verrou n'est pas satisfait). Le composant garde son état interne.
  const [preamorce, setPreamorce] = useState(null)
  const [textesPre, setTextesPre] = useState([])   // saisies de la préamorce, pour le contrôle des noms
  // Jeton de génération : toute modification ou nouveau lancement périme les générations en cours.
  const jeton = useRef(0)
  const [choisis, setChoisis]           = useState([])
  // Alertes sur la séquence finale (durée, faits), montrées au-dessus de la zone éditable.
  const [controle, setControle]         = useState(null)
  const [generating, setGenerating] = useState(false)
  const [resultat, setResultat]     = useState('')
  const [texteFinal, setTexteFinal] = useState('')
  const [error, setError]           = useState('')
  const [saved, setSaved]           = useState(false)
  const [saving, setSaving]         = useState(false)
  // Séquence telle qu'enregistrée : point de départ de la page Supports.
  const [enregistree, setEnregistree] = useState(null)
  const [exporting, setExporting]   = useState(false)

  // Toute modification en amont rend caducs les questions, propositions et séquence affichées.
  function reinitialiser() {
    jeton.current += 1
    setGenerating(false)
    setQuestions(null)
    setReponses([])
    setPropositions(null)
    setChoisis([])
    setResultat('')
    setTexteFinal('')
    setSaved(false)
    setError('')
    setArVerifies(false)
    setFiche(null)
  }

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
    reinitialiser()
  }

  function toggleProfil(val) {
    setForm(prev => ({
      ...prev,
      profils: prev.profils.includes(val)
        ? prev.profils.filter(p => p !== val)
        : [...prev.profils, val],
    }))
    reinitialiser()
  }

  function majFiches(next) {
    setFiches(next)
    reinitialiser()
  }

  function ajouterContexte(texte) {
    setForm(prev => prev.description.includes(texte)
      ? prev
      : { ...prev, description: [prev.description.trim(), texte].filter(Boolean).join('\n') })
  }

  const gardes = fiches.items.filter(i => i.garde && i.texte.trim())
  const au = [...new Set(gardes.filter(i => i.type === 'AU').map(i => i.texte.trim()))]
  const ar = [...new Set(gardes.filter(i => i.type === 'AR').map(i => i.texte.trim()))]
  const conflits = contradictions([...au, ...ar])
  // Seuls les conflits entre AU sont arbitrés pour l'IA : les AR ne quittent pas le navigateur.
  const conflitsAu = contradictions(au)
  const cleConflit = ([a]) => normaliser(a)
  const conflitsRegles = conflitsAu.every(c => arbitrages[cleConflit(c)]?.trim())

  function contexteIA(extra = {}) {
    return {
      titre: form.titre, matiere: form.matiere, niveau: form.niveau, type_enseignement: form.type_enseignement,
      objectif: form.objectif, nb_seances: form.nb_seances, duree_seance: form.duree_seance, profils: form.profils,
      effectif: form.effectif, materiel: form.materiel, description: form.description,
      ...champsPreamorce(preamorce, form.freins),
      au, criteres: lignes(form.criteres).join(' ; '),
      arbitrages: conflitsAu.map(c => `« ${c[0]} » / « ${c[1]} » : ${arbitrages[cleConflit(c)]}`),
      reponses: (questions ?? []).map((q, i) => ({ question: q.question, reponse: reponses[i] })),
      ...extra,
    }
  }

  async function appeler(action, context) {
    const res = await apiFetch('/api/generate', { action, context })
    const data = await res.json()
    if (!res.ok) throw Object.assign(new Error(data.error ?? 'Erreur serveur'), { code: data.code })
    return data.text
  }

  // `travail(valide)` : `valide()` devient faux si une modification a périmé cette génération ; son résultat est alors ignoré.
  async function lancer(etape, travail) {
    const mien = ++jeton.current
    const valide = () => mien === jeton.current
    setGenerating(etape)
    setError('')
    try {
      await travail(valide)
    } catch (err) {
      if (valide()) setError(err.message)
    }
    if (valide()) setGenerating(false)
  }

  // Lot ancré sur les comptages et contre-épreuvé ; en échec, aucun lot n'est affiché et l'état précédent est conservé.
  async function chargerPropositions(context, valide) {
    if (!preamorce) throw new Error("La préamorce comptée est requise avant les propositions.")
    const r = await genererSingulier({ appeler, context, notions: preamorce.notions, comptages: preamorce.comptages, essaisMax: 5 })
    if (!valide()) return
    if (r.statut !== 'ok') {
      setError(r.raison === 'proximite' ? MESSAGE_ECHEC : MESSAGE_ECHEC_TECHNIQUE)
      return
    }
    setPropositions(r.propositions)
    setChoisis([])
  }

  function demarrer() {
    reinitialiser()
    lancer('questions', async (valide) => {
      const context = { ...contexteIA(), reponses: [] }
      const { questions: q } = JSON.parse(await appeler('cua_questions', context))
      if (!valide()) return
      const liste = q.slice(0, 4)
      setQuestions(liste)
      setReponses(liste.map(() => ''))
      if (!liste.length) await chargerPropositions(context, valide)
    })
  }

  function proposer() {
    setResultat('')
    setSaved(false)
    lancer('propositions', valide => chargerPropositions(contexteIA(), valide))
  }

  const retenues = propositions ? Object.values(propositions).flat().filter(p => choisis.includes(p.id)) : []

  function generer() {
    setResultat('')
    setTexteFinal('')
    setSaved(false)
    setControle(null)
    lancer('sequence', async (valide) => {
      const r = await genererSequence({ appeler, context: contexteIA({
        choix: retenues.map(p => ({ pilier: NOMS_PILIERS[p.pilier], titre: p.titre, description: p.description, materiel: p.materiel, considerations: p.considerations, bloom: p.bloom, progression: p.progression, sens: p.sens, acces_ebs: p.acces_ebs, a_corriger: p.erreur_signalee })),
      }) })
      if (!valide()) return
      setControle({ alertes: r.alertes, faitsVerifies: r.faitsVerifies })
      const complet = avecCriteres(r.texte, form.criteres)
      setResultat(complet)
      setTexteFinal(complet)
      setFiche(Object.fromEntries(PILIERS_CUA.map(p => [p.id, retenues.filter(x => x.pilier === p.id).map(x => x.titre)])))
    })
  }

  function assembler() {
    const texte = assemblerSequence({
      objectif: form.objectif, tache: form.tache, criteres: form.criteres,
      nbSeances: form.nb_seances, propositions: manuel,
    })
    setResultat(texte)
    setTexteFinal(texte)
    setSaved(false)
    setFiche(manuel)
  }

  async function exporterDocx() {
    setExporting(true)
    await exportSequenceDocx({
      titre:             form.titre,
      matiere:           form.matiere,
      niveau:            form.niveau,
      typeEnseignement:  form.type_enseignement,
      objectif:          form.objectif,
      nbSeances:         form.nb_seances,
      profils:           form.profils,
      texteFinal,
    })
    setExporting(false)
  }

  // Ce dont la page Supports a besoin. Les aménagements raisonnables n'y figurent pas.
  function contexteSupports() {
    const choix = mode === 'ia'
      ? retenues.map(p => ({ pilier: NOMS_PILIERS[p.pilier], titre: p.titre, description: p.description, acces_ebs: p.acces_ebs, bloom: p.bloom }))
      : Object.entries(manuel).flatMap(([pilier, l]) => l.map(t => ({ pilier: NOMS_PILIERS[pilier], titre: t, description: '' })))
    return { chapitre: preamorce?.cours ?? '', criteres: lignes(form.criteres).join('\n'), choix, bloom: niveauVise(form.objectif, choix), au }
  }

  async function sauvegarder() {
    setSaving(true)
    setError('')
    const ligne = {
      user_id:           user.id,
      titre:             form.titre,
      matiere:           form.matiere,
      niveau:            form.niveau,
      type_enseignement: form.type_enseignement,
      objectif:          form.objectif,
      nb_seances:        parseInt(form.nb_seances),
      profils_cibles:    form.profils,
      sequence_ia:       mode === 'ia' ? resultat : null,
      texte_final:       texteFinal,
    }
    const contexte = contexteSupports()
    const inserer = (l) => supabase.from('diff_sequences').insert(l).select('id').single()
    let { data, error: erreur } = await inserer({ ...ligne, contexte })
    // Base sans la colonne contexte : la séquence est quand même enregistrée.
    if (['PGRST204', '42703'].includes(erreur?.code)) ({ data, error: erreur } = await inserer(ligne))
    if (erreur) setError(`Enregistrement impossible : ${erreur.message}`)
    else {
      setSaved(true)
      setEnregistree({ ...ligne, id: data.id, contexte })
    }
    setSaving(false)
  }

  const manques = [
    !form.titre.trim() && 'le titre',
    !form.objectif.trim() && "l'objectif",
    !lignes(form.criteres).length && 'les critères de réussite',
    mode === 'manuel' && !form.tache.trim() && 'la tâche commune',
    mode === 'manuel' && !piliersComplets(manuel) && 'au moins une proposition par principe',
    mode === 'ia' && !preamorce && 'la préamorce faite avec la classe (retour de comptage sur les notions clés)',
    ...(mode === 'ia' ? CHAMPS_CONTEXTE.filter(c => !form[c.id].trim()).map(c => `« ${c.label} »`) : []),
    fiches.items.length > 0 && !fiches.relu && 'la relecture des aménagements',
    mode === 'ia' && !conflitsRegles && 'votre arbitrage sur les aménagements contradictoires',
  ].filter(Boolean)
  const nomsSaisis = nomsDans(
    [form.titre, form.objectif, form.tache, form.criteres, form.effectif, form.materiel, form.description, form.freins,
      ...(mode === 'ia' ? [...Object.values(preamorce?.notes ?? {}), ...textesPre] : []), ...reponses, ...Object.values(arbitrages), ...Object.values(manuel).flat()].join(' \n '),
    fiches.noms,
  )
  const arAVerifier = ar.length > 0 && !arVerifies
  const reponsesCompletes = reponses.every(r => r.trim())
  const bloque = Boolean(generating) || manques.length > 0 || nomsSaisis.length > 0

  const panneauAr = ar.length > 0 && (
    <div className="card border-jfb-rose">
      <h2 className="font-semibold text-gray-800 mb-2">Aménagements raisonnables à confronter à vos choix</h2>
      <ul className="list-disc pl-5 text-base text-gray-700 mb-2">
        {ar.map(l => <li key={l}>{l}</li>)}
      </ul>
      {conflits.filter(c => !conflitsAu.some(a => a[0] === c[0])).map(c => (
        <p key={c[0]} className="text-base text-red-700 mb-2">Contradiction à trancher dans vos choix : « {c[0]} » et « {c[1]} ».</p>
      ))}
      <p className="text-base text-gray-600 mb-2">Ces lignes restent dans votre navigateur. L'IA ne les reçoit pas : elle peut proposer des choses incompatibles.</p>
      <label className="flex items-start gap-2 text-base font-medium text-gray-800">
        <input type="checkbox" className="w-5 h-5 mt-0.5" checked={arVerifies} onChange={e => setArVerifies(e.target.checked)} />
        J'ai vérifié que mes choix restent praticables avec ces aménagements.
      </label>
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Séquence CUA</h1>
        <p className="text-gray-500 text-sm mt-1">
          Une activité pour toute la classe, un même objectif, les mêmes critères de réussite : seuls les chemins varient.
        </p>
      </div>

      <fieldset className="card">
        <legend className="font-semibold text-base text-gray-800 px-1">Comment voulez-vous construire la séquence ?</legend>
        {[['ia', 'Avec l\'IA', 'L\'IA pose des questions et propose des options ; vous choisissez.'],
          ['manuel', 'Sans IA', 'Vous écrivez vos propositions, puis une banque d\'idées complète. Rien n\'est envoyé à un service d\'IA.']].map(([id, label, aide]) => (
          <label key={id} className="flex items-start gap-2 text-base text-gray-800 mb-2 cursor-pointer">
            <input type="radio" name="mode" className="w-5 h-5 mt-0.5" checked={mode === id}
              onChange={() => {
                if (mode === 'ia' && id !== mode && textesPre.some(t => t?.trim())
                  && !window.confirm('Changer de parcours efface la préamorce en cours (cours, notions, comptages). Continuer ?')) return
                setMode(id); reinitialiser(); setPreamorce(null); setTextesPre([])
              }} />
            <span><strong>{label}</strong> : {aide}</span>
          </label>
        ))}
      </fieldset>

      {/* Rappel CUA */}
      <div className="grid grid-cols-3 gap-3">
        {PRINCIPES_CUA.map(p => (
          <div key={p.id} className="card py-3 px-4 border-jfb-bordure bg-jfb-subtil">
            <div className="mb-1"><IconePilier id={p.id} /></div>
            <div className="text-xs font-semibold text-jfb-noir">{p.label}</div>
            <div className="text-xs text-gray-600 mt-0.5">{p.description}</div>
          </div>
        ))}
      </div>

      <ImportFiches value={fiches} onChange={majFiches} onContexte={ajouterContexte} />

      {mode === 'ia' && conflitsAu.length > 0 && (
        <div className="card border-jfb-rose">
          <h2 className="font-semibold text-gray-800 mb-2">Aménagements contradictoires : comment trancher ?</h2>
          {conflitsAu.map(c => (
            <div key={cleConflit(c)} className="mb-3">
              <label className="label text-base" htmlFor={`arb-${cleConflit(c)}`}>« {c[0]} » et « {c[1]} »</label>
              <input id={`arb-${cleConflit(c)}`} className="input text-base" value={arbitrages[cleConflit(c)] ?? ''}
                placeholder="Ex : carte mentale proposée au choix, jamais imposée"
                onChange={e => { setArbitrages(prev => ({ ...prev, [cleConflit(c)]: e.target.value })); reinitialiser() }} />
              <p className="text-sm text-gray-600 mt-1">Votre décision est transmise à l'IA. Vous pouvez aussi décocher une des deux lignes.</p>
            </div>
          ))}
        </div>
      )}

      {/* Formulaire */}
      <div className="card">
        <h2 className="font-semibold text-gray-800 mb-4">Paramètres de la séquence</h2>
        <div className="space-y-4">
          <div>
            <label className="label">Titre de la séquence</label>
            <input className="input" value={form.titre}
              onChange={e => update('titre', e.target.value)}
              placeholder="Ex : La phrase complexe — 2e degré" />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Niveau</label>
              <select className="input" value={form.niveau} onChange={e => update('niveau', e.target.value)}>
                <option value="">Choisir...</option>
                {NIVEAUX.map(n => <option key={n.value} value={n.value}>{n.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Type d'enseignement</label>
              <select className="input" value={form.type_enseignement} onChange={e => update('type_enseignement', e.target.value)}>
                <option value="">Choisir...</option>
                {TYPES_ENSEIGNEMENT.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Matière</label>
              <input className="input" value={form.matiere}
                onChange={e => update('matiere', e.target.value)} placeholder="Français..." />
            </div>
          </div>

          <div>
            <label className="label">Objectif final de la séquence</label>
            <textarea className="input resize-none h-20" value={form.objectif}
              onChange={e => update('objectif', e.target.value)}
              placeholder="L'élève est capable de... à la fin de la séquence." />
          </div>

          <div>
            <label className="label" htmlFor="duree_seance">Durée d'une séance</label>
            <select id="duree_seance" className="input w-40" value={form.duree_seance} aria-describedby="duree-aide"
              onChange={e => update('duree_seance', e.target.value)}>
              {['45', '50', '90', '100'].map(n => (
                <option key={n} value={n}>{n} minutes</option>
              ))}
            </select>
            <p id="duree-aide" className="text-base text-gray-600 mt-1">Ex : 50 pour une heure de cours. L'app additionne les minutes de chaque séance et signale tout dépassement.</p>
          </div>

          <div>
            <label className="label">Nombre de séances souhaité</label>
            <select className="input w-40" value={form.nb_seances} onChange={e => update('nb_seances', e.target.value)}>
              {['2', '3', '4', '5', '6', '8'].map(n => (
                <option key={n} value={n}>{n} séances</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label text-base" htmlFor="criteres">Critères de réussite communs (obligatoire, un par ligne)</label>
            <textarea id="criteres" className="input resize-y text-base" rows={3} value={form.criteres} aria-describedby="criteres-aide"
              placeholder={'Ex : la réponse cite deux causes\nEx : le mot « densité » est employé correctement'}
              onChange={e => update('criteres', e.target.value)} />
            <p id="criteres-aide" className="text-base text-gray-600 mt-1">Les mêmes quel que soit le moyen choisi par l'élève. Ils sont recopiés tels quels dans la séquence et la fiche classe.</p>
          </div>

          {mode === 'manuel' && (
            <div>
              <label className="label text-base" htmlFor="tache">Tâche commune à toute la classe (obligatoire)</label>
              <textarea id="tache" className="input resize-y text-base" rows={2} value={form.tache} aria-describedby="tache-aide"
                placeholder="Ex : expliquer à quelqu'un qui n'était pas là pourquoi la glace flotte"
                onChange={e => update('tache', e.target.value)} />
              <p id="tache-aide" className="text-base text-gray-600 mt-1">Une seule tâche pour tous ; les choix portent sur la façon d'y arriver.</p>
            </div>
          )}

          {mode === 'ia' && CHAMPS_CONTEXTE.map(c => (
            <div key={c.id}>
              <label className="label" htmlFor={c.id}>{c.label} (obligatoire)</label>
              <textarea id={c.id} className="input resize-y text-base" rows={c.id === 'description' ? 4 : 2}
                value={form[c.id]} placeholder={c.placeholder} aria-describedby={`${c.id}-aide`}
                onChange={e => update(c.id, e.target.value)} />
              <p id={`${c.id}-aide`} className="text-sm text-gray-600 mt-1">{c.aide}</p>
            </div>
          ))}

          {mode === 'ia' && (
            <div>
              <label className="label" htmlFor={CHAMP_FREINS.id}>{CHAMP_FREINS.label}</label>
              <textarea id={CHAMP_FREINS.id} className="input resize-y text-base" rows={2}
                value={form.freins} placeholder={CHAMP_FREINS.placeholder} aria-describedby={`${CHAMP_FREINS.id}-aide`}
                onChange={e => update(CHAMP_FREINS.id, e.target.value)} />
              <p id={`${CHAMP_FREINS.id}-aide`} className="text-base text-gray-600 mt-1">{CHAMP_FREINS.aide}</p>
            </div>
          )}

          <div>
            <label className="label">Profils à prendre en compte (facultatif)</label>
            <div className="grid grid-cols-4 gap-2">
              {PROFILS.map(p => (
                <button
                  key={p.value}
                  onClick={() => toggleProfil(p.value)}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-left text-xs transition-all ${
                    form.profils.includes(p.value)
                      ? 'border-jfb-rose bg-jfb-beige'
                      : 'border-gray-200 hover:border-jfb-gris-cl'
                  }`}
                >
                  <span>{p.icon}</span>
                  <span className="text-gray-700">{p.label.split('/')[0].trim()}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {nomsSaisis.length > 0 && (
        <p role="alert" className="text-base text-red-700">Retirez de vos saisies ce prénom ou nom présent dans la fiche : {nomsSaisis.join(', ')}</p>
      )}
      {mode === 'ia' && (
        <PreamorceCours contexte={contexteIA()} freins={form.freins} onPret={setPreamorce} onModifie={reinitialiser}
          onTextes={setTextesPre} noms={nomsSaisis} genere={generating} />
      )}
      {mode === 'manuel' && (
        <>
          <ParcoursManuel value={manuel} onChange={v => { setManuel(v); setResultat(''); setSaved(false); setArVerifies(false); setFiche(null) }} />
          {panneauAr}
        </>
      )}
      <div>
        {mode === 'ia' ? (
          <button type="button" onClick={demarrer} disabled={bloque} className="btn-accent w-full py-3 text-base font-semibold">
            {generating === 'questions' ? 'Analyse de votre contexte...' : '1. Préparer les propositions'}
          </button>
        ) : (
          <button type="button" onClick={assembler} disabled={bloque || arAVerifier} className="btn-accent w-full py-3 text-base font-semibold">
            Assembler la séquence
          </button>
        )}
        {mode === 'manuel' && arAVerifier && <p className="text-base text-gray-600 mt-1">Cochez la vérification des aménagements raisonnables.</p>}
        {manques.length > 0 && <p className="text-sm text-gray-600 mt-1">Il manque : {manques.join(', ')}.</p>}
      </div>

      {questions?.length > 0 && (
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Questions avant les propositions</h2>
          {questions.map((q, i) => {
            const repondre = v => {
              setReponses(prev => prev.map((r, j) => (j === i ? v : r)))
              jeton.current += 1; setGenerating(false)
              setPropositions(null); setChoisis([]); setResultat(''); setSaved(false)
            }
            return (
              <div key={i} className="mb-4">
                <label className="label text-base" htmlFor={`q${i}`}>{q.question}</label>
                <div className="flex gap-2">
                  <input id={`q${i}`} className="input text-base" value={reponses[i] ?? ''} placeholder="Votre réponse"
                    onChange={e => repondre(e.target.value)} />
                  <button type="button" className="btn-secondary whitespace-nowrap" onClick={() => repondre('Je ne sais pas')}>Je ne sais pas</button>
                </div>
                <p className="text-sm text-gray-600 mt-1">{q.pourquoi}</p>
              </div>
            )
          })}
          <button type="button" onClick={proposer} disabled={bloque || !reponsesCompletes} className="btn-accent w-full py-3 text-base font-semibold">
            {generating === 'propositions' ? 'Propositions en cours...' : '2. Voir les propositions'}
          </button>
          {generating === 'propositions' && (
            <p className="text-base text-gray-700 mt-2" role="status">Les propositions sont relues puis mises à l'épreuve d'une autre classe : comptez environ 7 minutes, parfois plus. Gardez cette page ouverte.</p>
          )}
        </div>
      )}
      {questions?.length === 0 && !propositions && !generating && (
        <button type="button" onClick={proposer} disabled={bloque} className="btn-secondary">Relancer les propositions</button>
      )}

      {propositions && (
        <div className="space-y-4">
          <h2 className="font-semibold text-gray-800 text-lg">Choisissez vos propositions</h2>
          {PRINCIPES_CUA.map(p => (
            <fieldset key={p.id} className="card">
              <legend className="font-semibold text-base text-jfb-noir px-1"><IconePilier id={p.id} className="inline w-6 h-6 mr-2" />{p.label}</legend>
              <div className="grid gap-3 md:grid-cols-3">
                {propositions[p.id].map(x => (
                  <label key={x.id} className={`block rounded-lg border p-3 cursor-pointer text-base ${choisis.includes(x.id) ? 'border-jfb-rose bg-jfb-beige' : 'border-gray-200'}`}>
                    <span className="flex items-start gap-2 font-semibold text-gray-800">
                      <input type="checkbox" className="w-5 h-5 mt-0.5" checked={choisis.includes(x.id)}
                        onChange={() => { setChoisis(prev => prev.includes(x.id) ? prev.filter(id => id !== x.id) : [...prev, x.id]); setResultat(''); setSaved(false); setArVerifies(false); setFiche(null) }} />
                      {x.titre}
                    </span>
                    <span className="block mt-2 text-gray-700">{x.description}</span>
                    <span className="block mt-2 text-sm text-gray-600">Matériel : {x.materiel}</span>
                    {x.erreur_signalee && <span className="block mt-2 text-base text-red-900 bg-red-50 border border-red-300 rounded p-2"><strong>Erreur signalée par la relecture de l'IA, à corriger ou à écarter :</strong> {x.erreur_signalee}</span>}
                    {x.a_relire && <span className="block mt-2 text-base text-amber-900 bg-amber-50 rounded p-2">À vérifier avant usage : {x.a_relire}</span>}
                    {x.sens && <span className="block mt-2 text-base text-gray-800">Pourquoi cela compte : {x.sens}</span>}
                    {Array.isArray(x.progression) && x.progression.length > 0 && (
                      <span className="block mt-2 text-base text-gray-800">
                        Progression :
                        <ol className="list-decimal ml-5">
                          {x.progression.map((e, i) => <li key={i}><strong>{LIBELLES_BLOOM[e.bloom] ?? e.bloom}</strong> : {e.tache}</li>)}
                        </ol>
                      </span>
                    )}
                    {x.acces_ebs && <span className="block mt-2 text-base text-gray-800">Accessible à tous : {x.acces_ebs}</span>}
                    {Array.isArray(x.considerations) && x.considerations.length > 0 && (
                      <span className="block mt-2 text-base text-gray-700">
                        CUA 3.0 : {x.considerations.map(c => `${c} ${repereCua30(c) ?? ''}`.trim()).join(' · ')}
                        {x.bloom && ` — niveau visé : ${LIBELLES_BLOOM[x.bloom] ?? x.bloom}`}
                      </span>
                    )}
                    {(() => {
                      const a = ligneAncrage(x.ancrage, preamorce?.notions)
                      return a && <span className="block mt-2 text-base text-gray-800">Ancrage : {a.notion} ({a.categorie}) — {a.effet}</span>
                    })()}
                  </label>
                ))}
              </div>
              {!propositions[p.id].some(x => choisis.includes(x.id)) && (
                <p className="text-sm text-gray-600 mt-2">Aucune proposition retenue pour ce principe.</p>
              )}
            </fieldset>
          ))}
          <p className="text-base text-gray-900 bg-amber-50 border border-amber-300 rounded p-3">
            Les faits sont vérifiés par une IA, qui peut se tromper ou laisser passer une erreur. Relisez chaque proposition retenue avant de la présenter aux élèves.
          </p>
          <p className="text-base text-gray-700">
            Cadre : Conception universelle de l'apprentissage 3.0 (CAST, 2024). Les codes sont des pistes à combiner, pas une liste à cocher. Formulations originales, non reprises du CAST. Source hors corpus RISS.
          </p>
          {panneauAr}
          <button type="button" onClick={generer} disabled={bloque || !retenues.length || arAVerifier} className="btn-accent w-full py-3 text-base font-semibold">
            {generating === 'sequence' ? 'Génération en cours...' : `3. Générer la séquence avec ${retenues.length} choix`}
          </button>
        </div>
      )}

      {error && (
        <div className="card bg-red-50 border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {/* Résultat */}
      {resultat && (
        <div className="card border-jfb-bordure">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">{mode === 'ia' ? 'Séquence générée' : 'Votre séquence'}</h2>
            <span className="text-sm text-gray-600 bg-gray-100 px-2 py-1 rounded-full">{mode === 'ia' ? '80% IA — à adapter' : 'Sans IA'}</span>
          </div>

          {mode === 'ia' && (
            <div className="bg-jfb-subtil rounded-xl p-4 mb-4 text-base text-gray-700 whitespace-pre-wrap leading-relaxed border border-jfb-bordure">
              {resultat}
            </div>
          )}

          {mode === 'ia' && controle && (
            <div className="rounded-xl p-4 mb-4 text-base border border-amber-300 bg-amber-50 text-gray-800" role="status">
              {controle.alertes.length > 0 ? (
                <>
                  <p className="font-semibold mb-1">À vérifier avant de l'utiliser : vous décidez.</p>
                  <ul className="list-disc pl-5">{controle.alertes.map((a, i) => <li key={i}>{a}</li>)}</ul>
                </>
              ) : (
                <p>Les durées tiennent dans vos séances.</p>
              )}
              <p className="mt-2">{controle.faitsVerifies
                ? "Les faits sont vérifiés par une IA, qui peut laisser passer une erreur : relisez la séquence."
                : "Les faits de cette séquence n'ont pas pu être vérifiés. Relisez-les."}</p>
            </div>
          )}

          <div>
            <label className="label">Votre version finalisée (personnalisez, ajustez)</label>
            <textarea
              className="input resize-y h-64 text-base"
              value={texteFinal}
              onChange={e => { setTexteFinal(e.target.value); setSaved(false) }}
            />
          </div>

          {saved && enregistree && (
            <button type="button" className="btn-accent w-full py-3 text-base font-semibold mt-4"
              onClick={() => navigate('/supports', { state: { sequence: enregistree, noms: fiches.noms } })}>
              Préparer les supports de cette séquence
            </button>
          )}

          <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
            <div className="flex gap-2">
              <button
                onClick={exporterDocx}
                disabled={exporting || !texteFinal.trim()}
                className="btn-secondary text-sm"
              >
                {exporting ? 'Export...' : '⬇ DOCX'}
              </button>
              <button
                onClick={sauvegarder}
                disabled={saving || saved || !texteFinal.trim()}
                className={saved ? 'btn-secondary text-sm' : 'btn-primary text-sm'}
              >
                {saved ? 'Sauvegardé ✓' : saving ? 'Enregistrement...' : 'Sauvegarder'}
              </button>
            </div>
          </div>
        </div>
      )}

      {resultat && fiche && (
        <FicheClasse
          key={resultat}
          titre={form.titre}
          tacheInitiale={mode === 'manuel' ? form.tache : form.objectif}
          criteresInitiaux={form.criteres}
          choixInitiaux={fiche}
          nomsInterdits={t => nomsDans(t, fiches.noms)}
        />
      )}

      <div className="text-base text-gray-600 border-t border-gray-200 pt-4">
        <h2 className="font-semibold text-gray-800">Sur quoi repose cet écran</h2>
        <ul className="list-disc pl-5 mt-1 space-y-1">
          <li>CAST (2024), lignes directrices 3.0 : cadre des trois principes. Hors corpus RISS.</li>
          <li>Alvarez (2024), RISS W4402615917 : présentation de la CUA, sans mesure d'effet.</li>
          <li>Rusconi (2025), RISS W4414205903 : effets d'une formation à la CUA sur des enseignants, pas sur les élèves.</li>
          <li>Cnesco (2017), RISS hal-04622717 : des objectifs communs et des chemins variés, sans abaisser l'exigence. Porte sur la différenciation, pas sur la CUA.</li>
        </ul>
        <p className="mt-2">La CUA est un cadre de conception : ses effets sur les apprentissages des élèves restent à établir solidement.</p>
      </div>
    </div>
  )
}
