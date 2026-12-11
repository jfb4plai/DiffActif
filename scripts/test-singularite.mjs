/** Tests de la logique de singularité (sans appel IA) : node scripts/test-singularite.mjs */
import assert from 'node:assert/strict'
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

console.log('test-singularite : OK')
