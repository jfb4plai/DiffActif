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
const lotValide = () => Object.fromEntries(PIL.map((p) => [p, [0, 1, 2].map((i) => ({
  titre: `t${i}`, description: 'd', materiel: 'm',
  ancrage: { notion_id: 'n1', categorie: 'sait', effet: 'Pairage' },
}))]))
const lotZero = () => {
  const l = lotValide()
  l.representation[0].ancrage.categorie = 'ne_sait_pas'
  return l
}
const comptesCtx = { n1: { sait: 6, hesite: 3, confond: 9, ne_sait_pas: 0 } }
const ctxBase = { objectif: 'o' }
const mkAppeler = ({ lots = [], juges = [] } = {}) => {
  const n = { cua_propositions: 0, cua_juger: 0 }
  const recus = []
  const f = async (action, context) => {
    recus.push({ action, context })
    const i = n[action]++
    if (action === 'cua_propositions') {
      const l = lots[Math.min(i, lots.length - 1)] ?? lotValide
      return JSON.stringify(l())
    }
    const j = juges[Math.min(i, juges.length - 1)]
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

console.log('test-singularite : OK')
