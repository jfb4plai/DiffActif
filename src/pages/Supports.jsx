/**
 * Supports d'une séquence CUA enregistrée : fiche élève et vérification des acquis.
 * L'IA propose ; rien ne s'exporte ni ne s'enregistre sans relecture de l'enseignant.
 */
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { apiFetch } from '../lib/apiFetch'
import { NIVEAUX } from '../lib/constants'
import { NIVEAUX_BLOOM, LIBELLES_BLOOM } from '../lib/cua30'
import { nomsDans } from '../lib/ficheAmenag'
import { genererSupports, LIMITE_CHAPITRE } from '../lib/boucleSupport'
import { exportSupportDocx } from '../lib/exportSupport'
import { saisiesDepuisSequence, manques, anomalies, ficheExportable, nettoyerVerification } from '../lib/supportEdition'
import FicheEditeur from '../components/FicheEditeur'

async function appeler(action, context) {
  const res = await apiFetch('/api/generate', { action, context })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'La génération a échoué. Réessayez.'), { code: data.code })
  return data.text
}

const VIDE = saisiesDepuisSequence(null)
const BASE_PAS_A_JOUR = (erreur) => ['PGRST204', '42703'].includes(erreur?.code)

export default function Supports() {
  const { state } = useLocation()
  const [sequences, setSequences] = useState([])
  const [sequence, setSequence]   = useState(state?.sequence ?? null)
  const [saisies, setSaisies]     = useState(state?.sequence ? saisiesDepuisSequence(state.sequence) : VIDE)
  const [support, setSupport]     = useState(state?.sequence?.supports ?? null)
  const [relu, setRelu]           = useState(false)
  const [enCours, setEnCours]     = useState(false)
  const [message, setMessage]     = useState('')
  const [erreur, setErreur]       = useState('')
  const jeton = useRef(0)
  // Prénoms repérés dans les fiches d'aménagements de la séquence : jamais enregistrés.
  const nomsFiches = state?.noms ?? []

  useEffect(() => {
    supabase.from('diff_sequences').select('*').order('created_at', { ascending: false }).limit(50)
      .then(({ data, error }) => {
        if (error) setErreur(`Lecture de vos séquences impossible : ${error.message}`)
        else {
          setSequences(data ?? [])
          // Retour sur la page après enregistrement : la fiche en base n'est pas dans l'état de navigation.
          const connue = data?.find((s) => s.id === state?.sequence?.id)
          if (connue?.supports) {
            setSaisies(saisiesDepuisSequence(connue))
            setSupport((p) => p ?? connue.supports)
          }
        }
      })
  }, [state])

  function ouvrir(id) {
    const s = liste.find((x) => x.id === id) ?? null
    jeton.current += 1
    setSequence(s)
    setSaisies(saisiesDepuisSequence(s))
    setSupport(s?.supports ?? null)
    setRelu(false); setEnCours(false); setMessage(''); setErreur('')
  }

  const saisir = (champ, v) => { setSaisies((p) => ({ ...p, [champ]: v })); setRelu(false); setMessage('') }
  const modifier = (v) => { setSupport((p) => ({ ...p, ...v })); setRelu(false); setMessage('') }

  const absents = manques(saisies)
  const noms = nomsDans([saisies.chapitre, saisies.objectif, saisies.criteres].join(' \n '), nomsFiches)
  const tropLong = saisies.chapitre.trim().length > LIMITE_CHAPITRE

  async function generer() {
    if (support && !window.confirm('Régénérer remplace la fiche affichée et vos modifications. Continuer ?')) return
    const mien = ++jeton.current
    setEnCours(true); setErreur(''); setMessage(''); setRelu(false)
    try {
      const r = await genererSupports({ appeler, context: saisies })
      if (mien === jeton.current) setSupport(r)
    } catch (err) {
      if (mien === jeton.current) setErreur(err.message)
    }
    if (mien === jeton.current) setEnCours(false)
  }

  async function exporter(corrige) {
    setErreur('')
    try {
      await exportSupportDocx(ficheExportable(support.fiche), { verification: nettoyerVerification(support.verification), corrige })
    } catch (err) { setErreur(`Export impossible : ${err.message}`) }
  }

  async function enregistrer() {
    setErreur(''); setMessage('')
    const contexte = { chapitre: saisies.chapitre, criteres: saisies.criteres, choix: saisies.choix, bloom: saisies.bloom, au: saisies.au }
    const { data, error } = await supabase.from('diff_sequences').update({ contexte, supports: support }).eq('id', sequence.id).select('id')
    if (BASE_PAS_A_JOUR(error)) setErreur("La base de données n'est pas encore à jour pour les supports : exportez en Word pour ne rien perdre.")
    else if (error) setErreur(`Enregistrement impossible : ${error.message}`)
    else if (!data?.length) setErreur('Enregistrement impossible : séquence introuvable.')
    else {
      setMessage('Fiche enregistrée avec la séquence.')
      setSequences((l) => l.map((x) => (x.id === sequence.id ? { ...x, contexte, supports: support } : x)))
    }
  }

  const liste = sequence && !sequences.some((s) => s.id === sequence.id) ? [sequence, ...sequences] : sequences
  const pages = support ? anomalies(support.fiche, support.verification) : []
  const bloque = pages.length > 0 || !relu || !support?.fiche.activites.length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Supports de la séquence</h1>
        <p className="text-base text-gray-700 mt-1">La fiche élève et la vérification des acquis, construites à partir de votre cours et de vos choix.</p>
      </div>

      <div className="card">
        <label className="label text-base" htmlFor="sequence">Séquence enregistrée</label>
        <select id="sequence" className="input text-base" value={sequence?.id ?? ''} disabled={enCours} aria-describedby="sequence-aide"
          onChange={(e) => ouvrir(e.target.value)}>
          <option value="">Choisir une séquence...</option>
          {liste.map((s) => <option key={s.id} value={s.id}>{s.titre || 'Sans titre'}{s.supports ? ' (fiche enregistrée)' : ''}</option>)}
        </select>
        <p id="sequence-aide" className="text-base text-gray-600 mt-1">
          La fiche suit les choix de cette séquence. Aucune séquence ? <Link to="/sequence" className="underline">Créez et enregistrez-en une</Link>.
        </p>
      </div>

      {sequence && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-800">1. Ce qui sert à rédiger la fiche</h2>
          <div>
            <label className="label text-base" htmlFor="chapitre">Texte du chapitre</label>
            <textarea id="chapitre" rows={10} className="input resize-y text-base" value={saisies.chapitre} disabled={enCours} aria-describedby="chapitre-aide"
              placeholder="Ex : La cellule eucaryote a un noyau entouré d'une membrane..." onChange={(e) => saisir('chapitre', e.target.value)} />
            <p id="chapitre-aide" className="text-base text-gray-600 mt-1">
              La fiche n'utilise que les faits de ce texte. Il est envoyé à l'IA : aucun nom d'élève. {saisies.chapitre.trim().length} caractères sur {LIMITE_CHAPITRE}.
            </p>
          </div>
          <div>
            <label className="label text-base" htmlFor="objectif">Objectif</label>
            <textarea id="objectif" rows={2} className="input resize-y text-base" value={saisies.objectif} disabled={enCours} aria-describedby="objectif-aide"
              placeholder="Ex : Distinguer une cellule eucaryote d'une cellule procaryote" onChange={(e) => saisir('objectif', e.target.value)} />
            <p id="objectif-aide" className="text-base text-gray-600 mt-1">Recopié sur la fiche ; son verbe indique le niveau attendu.</p>
          </div>
          <div>
            <label className="label text-base" htmlFor="criteres">Critères de réussite, un par ligne</label>
            <textarea id="criteres" rows={3} className="input resize-y text-base" value={saisies.criteres} disabled={enCours} aria-describedby="criteres-aide"
              placeholder="Ex : je nomme les constituants de chaque cellule" onChange={(e) => saisir('criteres', e.target.value)} />
            <p id="criteres-aide" className="text-base text-gray-600 mt-1">Recopiés mot pour mot sur la fiche élève.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="label text-base" htmlFor="bloom">Niveau de Bloom visé</label>
              <select id="bloom" className="input text-base" value={saisies.bloom} disabled={enCours} aria-describedby="bloom-aide"
                onChange={(e) => saisir('bloom', e.target.value)}>
                <option value="">Choisir...</option>
                {NIVEAUX_BLOOM.map((n) => <option key={n} value={n}>{LIBELLES_BLOOM[n]}</option>)}
              </select>
              <p id="bloom-aide" className="text-base text-gray-600 mt-1">La vérification ne monte pas au-dessus.</p>
            </div>
            <div>
              <label className="label text-base" htmlFor="niveau">Niveau</label>
              <select id="niveau" className="input text-base" value={saisies.niveau} disabled={enCours} aria-describedby="niveau-aide"
                onChange={(e) => saisir('niveau', e.target.value)}>
                <option value="">Choisir...</option>
                {NIVEAUX.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
              </select>
              <p id="niveau-aide" className="text-base text-gray-600 mt-1">Règle le vocabulaire de la fiche.</p>
            </div>
            <div>
              <label className="label text-base" htmlFor="matiere">Matière</label>
              <input id="matiere" className="input text-base" value={saisies.matiere} disabled={enCours} aria-describedby="matiere-aide"
                placeholder="Ex : Sciences" onChange={(e) => saisir('matiere', e.target.value)} />
              <p id="matiere-aide" className="text-base text-gray-600 mt-1">Imprimée en tête de chaque page.</p>
            </div>
          </div>
          {absents.length > 0 && <p role="status" className="text-base text-gray-800 rounded-xl border border-jfb-rose px-3 py-2">Avant de générer, complétez : {absents.join(', ')}.</p>}
          {noms.length > 0 && <p role="alert" className="text-base text-red-700">Retirez ce prénom ou nom présent dans vos fiches d'aménagements : {noms.join(', ')}</p>}
          {tropLong && <p role="alert" className="text-base text-red-700">Chapitre trop long : découpez-le et faites une fiche par partie.</p>}
          <button type="button" className="btn-accent w-full py-3 text-base font-semibold" onClick={generer}
            disabled={enCours || absents.length > 0 || noms.length > 0 || tropLong}>
            {enCours ? 'Rédaction et vérification en cours...' : support ? 'Régénérer la fiche' : 'Générer la fiche'}
          </button>
          {enCours && <p role="status" className="text-base text-gray-700">Comptez moins d'une minute, parfois plus. Gardez cette page ouverte.</p>}
        </div>
      )}

      {erreur && <p role="alert" className="text-base text-red-700 rounded-xl border border-red-300 bg-red-50 px-3 py-2">{erreur}</p>}

      {sequence && support && (
        <>
          <h2 className="font-semibold text-gray-800 text-lg">2. La proposition : à corriger avec vos mots</h2>
          <div className="rounded-xl p-4 text-base border border-amber-300 bg-amber-50 text-gray-800" role="status">
            {support.alertes.length > 0 ? (
              <>
                <p className="font-semibold mb-1">Relevé à la génération, à vérifier : vous décidez.</p>
                <ul className="list-disc pl-5">{support.alertes.map((a, i) => <li key={i}>{a.replaceAll('**', '')}</li>)}</ul>
              </>
            ) : <p>Aucune anomalie relevée à la génération.</p>}
            <p className="mt-2">La relecture automatique ne voit pas tout : une consigne mal accordée à son tableau, un intitulé qui donne la réponse.</p>
          </div>

          <FicheEditeur fiche={support.fiche} verification={support.verification} onChange={modifier} onErreur={setErreur} />

          <div className="card space-y-3">
            <h2 className="font-semibold text-gray-800">3. Relire, exporter, enregistrer</h2>
            {pages.length > 0 && (
              <div role="alert" className="text-base text-red-700 rounded-xl border border-red-300 px-3 py-2">
                <p className="font-semibold">À corriger avant l'export :</p>
                <ul className="list-disc pl-5">{pages.map((m) => <li key={m}>{m}</li>)}</ul>
              </div>
            )}
            <label className="flex items-start gap-2 text-base font-medium text-gray-800">
              <input type="checkbox" className="w-5 h-5 mt-0.5" checked={relu} onChange={(e) => setRelu(e.target.checked)} />
              J'ai relu la fiche et la vérification, et je les ai ajustées à ma classe.
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary text-base min-h-[44px]" disabled={bloque} onClick={() => exporter(false)}>Word : fiche élève</button>
              <button type="button" className="btn-secondary text-base min-h-[44px]" disabled={bloque} onClick={() => exporter(true)}>Word : version enseignant</button>
              <button type="button" className="btn-secondary text-base min-h-[44px]" disabled={!relu} onClick={enregistrer}>Enregistrer la fiche</button>
            </div>
            <p className="text-base text-gray-600">Word fixe la pagination finale : feuilletez le document avant d'imprimer.</p>
            {message && <p role="status" className="text-base text-gray-800">{message}</p>}
          </div>
        </>
      )}
    </div>
  )
}
