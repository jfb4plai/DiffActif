/** Tests de la séquence CUA (sans appel IA) : node scripts/test-cua.mjs */
import assert from 'node:assert/strict'
import { assemblerSequence, avecCriteres, piliersComplets } from '../src/lib/cua.js'
import { SCHEMAS_CUA, messageCua, systemCua } from '../api/_cua.js'

const propositions = { representation: ['Schéma commenté'], action_expression: ['Oral ou écrit'], engagement: ['Sujet au choix'] }

assert.equal(piliersComplets(propositions), true)
assert.equal(piliersComplets({ ...propositions, engagement: ['  '] }), false)

const texte = assemblerSequence({ objectif: 'Expliquer', tache: 'Une explication', criteres: 'Deux causes\n\nUn mot juste', nbSeances: '4', propositions })
for (const attendu of ['Objectif commun : Expliquer', '- Deux causes\n- Un mot juste', 'Représentation\n- Schéma commenté', 'Engagement\n- Sujet au choix']) {
  assert.ok(texte.includes(attendu), attendu)
}
assert.ok(avecCriteres('Étape 1', 'Deux causes').endsWith('- Deux causes'))

// Même si un AR arrive dans le contexte, il ne figure dans aucun texte envoyé à l'IA.
const message = messageCua({ titre: 't', objectif: 'o', criteres: 'c', au: ['Casques disponibles'], ar: ['SECRET-AR'] })
assert.ok(message.includes('Casques disponibles'))
assert.ok(message.includes('Critères de réussite communs : c'))
assert.ok(!message.includes('SECRET-AR'))
assert.ok(!('ar' in SCHEMAS_CUA.cua_propositions.properties.engagement.items.properties))
assert.ok(!/raisonnables/i.test(systemCua('cua_propositions', '')))

console.log('test-cua : OK')
