/**
 * Contrôles déterministes d'un lot de propositions CUA, avant tout jugement par l'IA :
 * progression de Bloom visible, sens donné à l'apprentissage, ancrages non répétitifs.
 * Chaque fonction renvoie des `{ id, motif }` ; le motif sert de retour à la régénération ciblée.
 */
import { NIVEAUX_BLOOM } from './cua30.js'

const aplatir = (lot) => (Array.isArray(lot) ? lot : Object.values(lot ?? {}).flat())
const vide = (t) => typeof t !== 'string' || !t.trim()
const rang = (n) => NIVEAUX_BLOOM.indexOf(n)

const sansAccent = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const mots = (s) => sansAccent(s).split(/[^a-z0-9]+/).filter(Boolean)
const MOTS_VIDES = new Set(['dans', 'pour', 'avec', 'cette', 'leur', 'leurs', 'elles', 'nous', 'vous', 'sont', 'plus', 'tout', 'tous', 'mais', 'comme', 'ainsi', 'chaque', 'entre', 'sans', 'sera', 'donc', 'puisque', 'parce', 'eleves', 'eleve', 'classe'])
const signature = (s) => new Set(mots(s).filter((m) => m.length >= 4 && !MOTS_VIDES.has(m)))

function jaccard(a, b) {
  if (!a.size || !b.size) return 0
  let commun = 0
  for (const m of a) if (b.has(m)) commun++
  return commun / (a.size + b.size - commun)
}

/**
 * Progression de Bloom : 2 à 4 paliers, niveaux qui montent sans jamais redescendre, au moins
 * deux niveaux distincts, dernier palier = `bloom`, jamais en dessous du niveau exigé par
 * l'objectif (`niveauVise`, à défaut le niveau final le plus fréquent du lot) : aucune option
 * ne baisse l'exigence.
 */
export function validerProgression(lot, niveauVise) {
  const props = aplatir(lot)
  const finals = props.map((p) => p?.progression?.at?.(-1)?.bloom).filter((b) => NIVEAUX_BLOOM.includes(b))
  const freq = new Map()
  for (const b of finals) freq.set(b, (freq.get(b) ?? 0) + 1)
  const vise = NIVEAUX_BLOOM.includes(niveauVise) ? niveauVise : [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const out = []
  for (const p of props) {
    const prog = p?.progression
    if (!Array.isArray(prog) || prog.length < 2 || prog.length > 4) {
      out.push({ id: p?.id, motif: 'progression de Bloom absente ou hors de 2 à 4 paliers' })
      continue
    }
    if (prog.some((s) => !NIVEAUX_BLOOM.includes(s?.bloom) || vide(s?.tache))) {
      out.push({ id: p.id, motif: 'palier de progression sans niveau valide ou sans tâche' })
      continue
    }
    const rangs = prog.map((s) => rang(s.bloom))
    if (rangs.some((r, i) => i > 0 && r < rangs[i - 1]) || new Set(rangs).size < 2) {
      out.push({ id: p.id, motif: 'la progression doit monter sans redescendre et franchir au moins deux niveaux' })
      continue
    }
    if (p.bloom !== prog.at(-1).bloom) {
      out.push({ id: p.id, motif: 'le niveau visé (bloom) doit être celui du dernier palier' })
      continue
    }
    if (vise && rang(p.bloom) < rang(vise)) {
      out.push({ id: p.id, motif: `la progression doit monter jusqu'à « ${vise} », le niveau exigé par l'objectif` })
    }
  }
  return out
}

/** Sens donné à l'apprentissage (7.4) : texte présent et assez développé pour ne pas être un slogan. */
export function validerSens(lot) {
  return aplatir(lot)
    .filter((p) => vide(p?.sens) || mots(p.sens).length < 8)
    .map((p) => ({ id: p?.id, motif: 'le sens donné à l\'apprentissage (vie quotidienne, idées répandues) est absent ou trop court' }))
}

/**
 * Ancrages et propositions répétitifs :
 * - effets d'ancrage trop proches (mots communs) ou ouverts par la même tournure plus de 2 fois ;
 * - une même notion portée par plus de 3 propositions quand la classe en compte au moins 3 ;
 * - titres identiques ou descriptions quasi identiques entre deux propositions.
 * La proposition la plus tardive du lot est celle qui porte le défaut.
 */
export function detecterRepetitions(lot, notions = []) {
  const props = aplatir(lot)
  const flags = new Map()
  const marquer = (p, motif) => { if (!flags.has(p.id)) flags.set(p.id, motif) }

  const effets = props.map((p) => signature(p?.ancrage?.effet))
  for (let j = 1; j < props.length; j++) {
    for (let i = 0; i < j; i++) {
      if (jaccard(effets[i], effets[j]) >= 0.5) marquer(props[j], `ancrage trop proche de celui de « ${props[i].titre} » : dire ce que ce comptage change ici et seulement ici`)
      if (sansAccent(props[i].titre).trim() === sansAccent(props[j].titre).trim()) marquer(props[j], `même titre que « ${props[i].titre} »`)
      if (jaccard(signature(props[i].description), signature(props[j].description)) >= 0.6) marquer(props[j], `description quasi identique à celle de « ${props[i].titre} »`)
    }
  }

  const ouvertures = new Map()
  props.forEach((p) => {
    const debut = mots(p?.ancrage?.effet).slice(0, 3).join(' ')
    if (!debut) return
    const n = (ouvertures.get(debut) ?? 0) + 1
    ouvertures.set(debut, n)
    if (n > 2) marquer(p, `l'effet d'ancrage commence par la même tournure que deux autres (« ${debut}… ») : varier la formulation`)
  })

  if (notions.length >= 3) {
    const parNotion = new Map()
    props.forEach((p) => {
      const id = p?.ancrage?.notion_id
      const n = (parNotion.get(id) ?? 0) + 1
      parNotion.set(id, n)
      if (n > 3) marquer(p, `la notion ${id} porte déjà 3 propositions : ancrer celle-ci sur une autre notion`)
    })
  }
  return [...flags.entries()].map(([id, motif]) => ({ id, motif }))
}
