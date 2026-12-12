/** Tests de la logique de singularité (sans appel IA) : node scripts/test-singularite.mjs */
import assert from 'node:assert/strict'
import { genererSingulier } from '../src/lib/boucleSingularite.js'
import { CATEGORIES, verrouPreamorce, comptagesMiroir, lotBienForme, validerAncrage } from '../src/lib/singularite.js'

const notions = [
  { id: 'n1', libelle: 'Accord du participe passé', cle: true },
  { id: 'n2', libelle: 'Ponctuation', cle: false },
]
const plein = { sait: 6, hesite: 3, confond: 9, ne_sait_pas: 2 }

assert.deepEqual(CATEGORIES, ['sait', 'hesite', 'confond', 'ne_sait_pas'])

// verrouPreamorce
let r = verrouPreamorce(notions, {}, 20)
assert.equal(r.ok, false)
assert.ok(r.manquantes.includes('Accord du participe passé'))
r = verrouPreamorce(notions, { n1: { sait: 0, hesite: 0, confond: 0, ne_sait_pas: 0 } }, 20)
assert.equal(r.ok, false)
assert.ok(r.manquantes.includes('Accord du participe passé'))
r = verrouPreamorce(notions, { n1: { sait: 6, hesite: 3, confond: 9, ne_sait_pas: 7 } }, 20)
assert.equal(r.ok, false)
assert.equal(r.erreurs.length, 1)
r = verrouPreamorce([notions[1]], {}, 20)
assert.equal(r.ok, true)
r = verrouPreamorce(notions, { n1: plein, n2: plein }, 20)
assert.equal(r.ok, true)
assert.equal(r.erreurs.length, 0)
assert.equal(verrouPreamorce(notions, { n1: plein }, 0).ok, false)

// comptagesMiroir
const entree = { n1: { ...plein } }
const copie = JSON.parse(JSON.stringify(entree))
let m = comptagesMiroir(notions, entree)
assert.deepEqual(m.n1, { sait: 20, hesite: 0, confond: 0, ne_sait_pas: 0 })
assert.deepEqual(entree, copie)
const tous = { n1: { sait: 20, hesite: 0, confond: 0, ne_sait_pas: 0 } }
m = comptagesMiroir(notions, tous)
assert.deepEqual(m.n1, { sait: 0, hesite: 0, confond: 0, ne_sait_pas: 20 })
assert.deepEqual(tous, { n1: { sait: 20, hesite: 0, confond: 0, ne_sait_pas: 0 } })

// lotBienForme
const trois = (p) => [1, 2, 3].map((i) => ({ id: `${p}${i}` }))
const lot = { representation: trois('r'), action_expression: trois('a'), engagement: trois('e') }
assert.equal(lotBienForme(lot), true)
assert.equal(lotBienForme({ ...lot, engagement: trois('e').slice(0, 2) }), false)
assert.equal(lotBienForme({ representation: lot.representation, action_expression: lot.action_expression }), false)

// validerAncrage
const prop = (id, ancrage) => ({ id, titre: 't', description: 'd', materiel: 'm', ancrage })
const ok = prop('ok', { notion_id: 'n1', categorie: 'sait', effet: 'Pairage entre élèves' })
const props = [
  ok,
  prop('zero', { notion_id: 'n1', categorie: 'ne_sait_pas', effet: 'x' }),
  prop('inconnue', { notion_id: 'zz', categorie: 'sait', effet: 'x' }),
  prop('blanc', { notion_id: 'n1', categorie: 'sait', effet: '   ' }),
  prop('cat', { notion_id: 'n1', categorie: 'autre', effet: 'x' }),
]
const invalides = validerAncrage(props, notions, { n1: { ...plein, ne_sait_pas: 0 } })
assert.deepEqual(invalides.sort(), ['blanc', 'cat', 'inconnue', 'zero'])
assert.ok(!invalides.includes('ok'))

// genererSingulier (boucle d'ancrage et de contre-épreuve)
const PIL = ['representation', 'action_expression', 'engagement']
const CODE = { representation: '2.5', action_expression: '5.1', engagement: '8.2' }
const EFFETS = ['Pairage des élèves qui savent avec ceux qui confondent', 'Exemples puisés dans les erreurs fréquentes du groupe', 'Rappel visuel avant chaque étape de la tâche', 'Temps de reformulation orale accordé aux hésitants', 'Choix du support laissé à chaque binôme', 'Modèle commenté à voix haute par un pair', 'Rotation des rôles pour réinvestir la règle', 'Cartes-mots affichées pour les termes nouveaux', 'Bilan collectif à partir des erreurs relevées']
const DESCRIPTIONS = ['Les élèves trient des étiquettes devant le tableau', 'Un schéma muet est complété par binômes en silence', 'Une courte démonstration filmée est commentée', 'Chaque groupe construit une maquette en carton', 'Les élèves enregistrent une explication sur tablette', 'Un jeu de rôle met en scène deux ouvriers', 'Un débat mouvant place chacun sur une ligne', 'Un défi chronométré oppose deux équipes', 'Chaque élève choisit une affiche à présenter']
const lotValide = () => Object.fromEntries(PIL.map((p, k) => [p, [0, 1, 2].map((i) => ({
  titre: `Titre ${p} ${i}`, description: DESCRIPTIONS[k * 3 + i], materiel: 'm',
  considerations: [CODE[p]], bloom: 'analyser', acces_ebs: 'Consigne dite et écrite',
  progression: [{ bloom: 'comprendre', tache: 'Observer des exemples' }, { bloom: 'analyser', tache: 'Comparer et classer' }],
  sens: 'Cette notion sert dans la vie de tous les jours, par exemple pour comprendre ce que racontent les gens autour de soi.',
  ancrage: { notion_id: 'n1', categorie: 'sait', effet: EFFETS[k * 3 + i] },
}))]))
const lotZero = () => {
  const l = lotValide()
  l.representation[0].ancrage.categorie = 'ne_sait_pas'
  return l
}
const comptesCtx = { n1: { sait: 6, hesite: 3, confond: 9, ne_sait_pas: 0 } }
const ctxBase = { objectif: 'o' }
const toutClair = (c) => ({ verdicts: Object.values(c.lot).flat().map((p) => ({ id: p.id, verdict: 'clair', motif: '' })) })
const mkAppeler = ({ lots = [], juges = [], relires = [toutClair], verifs = [() => ({ erreurs: [] })] } = {}) => {
  const n = { cua_propositions: 0, cua_juger: 0, cua_relire: 0, cua_verifier: 0 }
  const recus = []
  const f = async (action, context) => {
    recus.push({ action, context })
    const i = n[action]++
    if (action === 'cua_propositions') {
      const l = lots[Math.min(i, lots.length - 1)] ?? lotValide
      return JSON.stringify(l())
    }
    const liste = action === 'cua_relire' ? relires : action === 'cua_verifier' ? verifs : juges
    const j = liste[Math.min(i, liste.length - 1)]
    return JSON.stringify(j(context))
  }
  f.n = n
  f.recus = recus
  return f
}
const tousDepend = (c) => ({
  verdicts: Object.values(c.reel).flat().map((p) => ({ id: p.id, verdict: 'depend', justification: 'j' })),
})
const unInterch = (c) => ({
  verdicts: Object.values(c.reel).flat().map((p) => ({
    id: p.id, verdict: p.id === 'representation-0' ? 'interchangeable' : 'depend', justification: 'j',
  })),
})
const tousInterch = (c) => ({
  verdicts: Object.values(c.reel).flat().map((p) => ({ id: p.id, verdict: 'interchangeable', justification: 'j' })),
})

{
  const ap = mkAppeler({ juges: [tousDepend] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_propositions, 2)
  assert.equal(ap.n.cua_juger, 1)
  assert.equal(res.propositions.representation[0].id, 'representation-0')
  assert.equal(res.propositions.engagement[2].pilier, 'engagement')
  assert.deepEqual(res.interchangeables, [])
  // ids posés sur le lot réel et le miroir envoyés au juge
  const jug = ap.recus.find((x) => x.action === 'cua_juger').context
  assert.equal(jug.reel.representation[1].id, 'representation-1')
  assert.equal(jug.miroir.action_expression[2].id, 'action_expression-2')
}
{
  const ap = mkAppeler({ juges: [unInterch, tousDepend] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_propositions + ap.n.cua_juger, 6)
}
{
  const ap = mkAppeler({ juges: [tousInterch] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'echec')
  assert.equal(res.propositions, null)
  assert.ok(res.interchangeables.length > 0)
  assert.equal(ap.n.cua_propositions + ap.n.cua_juger, 9)
}
{
  // ancrage invalide à la 1re tentative : pas de juge ; 2e tentative valide
  const ap = mkAppeler({ lots: [lotZero, lotValide], juges: [tousDepend] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_juger, 1)
  assert.equal(ap.n.cua_propositions, 3)
}
{
  const res = genererSingulier({
    appeler: async () => { throw new Error('API surchargée') },
    context: ctxBase, notions, comptages: comptesCtx,
  })
  await assert.rejects(res, /API surchargée/)
}
{
  // classe « tous savent » : le miroir reçoit ne_sait_pas = total ; entrées non mutées
  const tousSavent = { n1: { sait: 20, hesite: 0, confond: 0, ne_sait_pas: 0 } }
  const ctx = { objectif: 'o', comptages: tousSavent }
  const avant = JSON.stringify({ ctx, notions, tousSavent })
  const ap = mkAppeler({ juges: [tousDepend] })
  await genererSingulier({ appeler: ap, context: ctx, notions, comptages: tousSavent })
  const miroir = ap.recus.filter((x) => x.action === 'cua_propositions')[1].context
  assert.equal(miroir.comptages.n1.ne_sait_pas, 20)
  assert.equal(JSON.stringify({ ctx, notions, tousSavent }), avant)
}
{
  // JSON illisible du juge : tentative échouée, pas d'erreur fatale
  const ap = mkAppeler({ juges: [tousDepend] })
  let k = 0
  const wrap = async (a, c) => (a === 'cua_juger' && k++ === 0 ? 'pas du json' : ap(a, c))
  const res = await genererSingulier({ appeler: wrap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
}
{
  // verdict manquant : traité comme interchangeable
  const ap = mkAppeler({ juges: [() => ({ verdicts: [] })] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx, essaisMax: 0 })
  assert.equal(res.statut, 'echec')
  assert.equal(res.interchangeables.length, 9)
}

{
  // Cas ambigu à la relecture : régénération ciblée (lot précédent + motif), puis lot accepté
  const ambigu = (c) => ({ verdicts: Object.values(c.lot).flat().map((p) => ({ id: p.id, verdict: p.id === 'engagement-1' ? 'a_regenerer' : 'clair', motif: p.id === 'engagement-1' ? 'taille supposée' : '' })) })
  const ap = mkAppeler({ juges: [tousDepend], relires: [ambigu, toutClair] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_relire, 2)
  const reprise = ap.recus.filter((x) => x.action === 'cua_propositions')[1].context
  assert.deepEqual(reprise.retours, [{ id: 'engagement-1', motif: 'taille supposée' }])
  assert.equal(reprise.precedent.engagement[1].id, 'engagement-1')
  assert.equal(ap.recus.find((x) => x.action === 'cua_relire').context.lot.representation[0].id, 'representation-0')
}
{
  // Défaut déterministe (ancrages répétitifs) : pas de relecture, retour ciblé sur la proposition fautive
  const repetitif = () => { const l = lotValide(); l.engagement[2].ancrage.effet = l.engagement[1].ancrage.effet; return l }
  const ap = mkAppeler({ lots: [repetitif, lotValide], juges: [tousDepend] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_relire, 1)
  const reprise = ap.recus.filter((x) => x.action === 'cua_propositions')[1].context
  assert.equal(reprise.retours.length, 1)
  assert.equal(reprise.retours[0].id, 'engagement-2')
  assert.match(reprise.retours[0].motif, /ancrage trop proche/)
}
{
  // Relecture illisible : tentative échouée (fail closed)
  const res = await genererSingulier({
    appeler: async (a) => (a === 'cua_propositions' ? JSON.stringify(lotValide()) : 'pas du json'),
    context: ctxBase, notions, comptages: comptesCtx, essaisMax: 0,
  })
  assert.equal(res.statut, 'echec')
}

{
  // Imprécision signalée : pas de régénération, la remarque accompagne la proposition
  const signale = (c) => ({ verdicts: Object.values(c.lot).flat().map((p) => ({ id: p.id, verdict: p.id === 'representation-2' ? 'a_signaler' : 'clair', motif: p.id === 'representation-2' ? 'images à choisir' : '' })) })
  const ap = mkAppeler({ juges: [tousDepend], relires: [signale] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_relire, 1)
  assert.equal(res.propositions.representation[2].a_relire, 'images à choisir')
  assert.equal('a_relire' in res.propositions.representation[0], false)
}

{
  // Refus persistant : deux régénérations, puis la proposition est livrée avec l'erreur signalée
  const toujours = (c) => ({ verdicts: Object.values(c.lot).flat().map((p) => ({ id: p.id, verdict: p.id === 'engagement-1' ? 'a_regenerer' : 'clair', motif: p.id === 'engagement-1' ? 'faux' : '' })) })
  let n = 0
  const varie = () => { const l = lotValide(); l.engagement[1].materiel = `m${n++}`; return l }
  const ap = mkAppeler({ lots: [varie, varie, varie], juges: [tousDepend], relires: [toujours] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx, essaisMax: 5 })
  assert.equal(res.statut, 'ok')
  assert.equal(ap.n.cua_relire, 3)
  assert.equal(res.propositions.engagement[1].erreur_signalee, 'faux')
  assert.equal('erreur_signalee' in res.propositions.engagement[0], false)
}

{
  // Erreur de fait : régénération ciblée avec la correction, même si la relecture trouve la carte claire
  const fausse = () => ({ erreurs: [{ id: 'action_expression-2', phrase: 'les levures du yaourt', correction: 'le yaourt est fait par des bactéries', gravite: 'fausse' }] })
  const nuance = () => ({ erreurs: [{ id: 'representation-0', phrase: 'contour net', correction: 'peu visible au microscope optique', gravite: 'a_nuancer' }] })
  const ap = mkAppeler({ juges: [tousDepend], verifs: [fausse, nuance] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  const reprise = ap.recus.filter((x) => x.action === 'cua_propositions')[1].context
  assert.deepEqual(reprise.retours.map((r) => r.id), ['action_expression-2'])
  assert.match(reprise.retours[0].motif, /yaourt.*bactéries/)
  assert.equal(ap.n.cua_verifier, 2)
}
{
  // Erreur persistante : toutes les erreurs de la carte sont montrées à l'enseignant
  const deux = () => ({ erreurs: [1, 2].map((k) => ({ id: 'engagement-1', phrase: `p${k}`, correction: `c${k}`, gravite: 'fausse' })) })
  let n = 0
  const varie = () => { const l = lotValide(); l.engagement[1].materiel = `m${n++}`; return l }
  const ap = mkAppeler({ lots: [varie, varie, varie], juges: [tousDepend], verifs: [deux] })
  const res = await genererSingulier({ appeler: ap, context: ctxBase, notions, comptages: comptesCtx, essaisMax: 5 })
  assert.equal(res.statut, 'ok')
  assert.match(res.propositions.engagement[1].erreur_signalee, /p1.*c1.*p2.*c2/)
}

{
  // Lot relu puis réparations qui échouent jusqu'au bout : le lot relu est livré, erreurs marquées
  const fausse = () => ({ erreurs: [{ id: 'engagement-1', phrase: 'p', correction: 'c', gravite: 'fausse' }] })
  const casse = () => { const l = lotValide(); l.engagement[1].sens = ''; return l }
  const ap = mkAppeler({ lots: [lotValide, casse, casse, lotValide], juges: [tousDepend], verifs: [fausse] })
  let n = 0
  const appeler = async (a, c) => (a === 'cua_propositions' && (n === 1 || n === 2) ? (n++, JSON.stringify(casse())) : (a === 'cua_propositions' && n++, ap(a, c)))
  const res = await genererSingulier({ appeler, context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.match(res.propositions.engagement[1].erreur_signalee, /« p » : c/)
  assert.ok(res.propositions.engagement[1].sens)
}
{
  // Une quatrième proposition ne fait pas échouer le lot
  const quatre = () => { const l = lotValide(); l.engagement.push({ ...l.engagement[0], titre: 'de trop' }); return l }
  const res = await genererSingulier({ appeler: mkAppeler({ lots: [quatre, quatre], juges: [tousDepend] }), context: ctxBase, notions, comptages: comptesCtx })
  assert.equal(res.statut, 'ok')
  assert.equal(res.propositions.engagement.length, 3)
}

console.log('test-singularite : OK')

// Troncature : tentative ratée (réessai), échec technique si elle se répète ; autres erreurs : remontent.
{
  const base = await import('../src/lib/boucleSingularite.js')
  let n = 0
  const tronque = async () => { n++; throw Object.assign(new Error('coupée'), { code: 'troncature' }) }
  const r = await base.genererSingulier({ appeler: tronque, context: ctxBase, notions: [{ id: 'n1', libelle: 'a', cle: true }], comptages: comptesCtx })
  assert.equal(r.statut, 'echec')
  assert.equal(r.raison, 'invalide')
  assert.equal(n, 3)
  await assert.rejects(base.genererSingulier({ appeler: async () => { throw new Error('réseau') }, context: ctxBase, notions: [{ id: 'n1', libelle: 'a', cle: true }], comptages: comptesCtx }), /réseau/)
  console.log('troncature : OK')
}
