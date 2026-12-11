/** Tests de la séquence CUA (sans appel IA) : node scripts/test-cua.mjs */
import assert from 'node:assert/strict'
import { assemblerSequence, avecCriteres, piliersComplets } from '../src/lib/cua.js'
import { SCHEMAS_CUA, MAX_TOKENS_CUA, messageCua, systemCua } from '../api/_cua.js'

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

// Singularité : ancrage obligatoire, nouvelles actions, message de préamorce.
const itemsEng = SCHEMAS_CUA.cua_propositions.properties.engagement.items
assert.ok(itemsEng.required.includes('ancrage'))
assert.deepEqual(itemsEng.properties.ancrage.properties.categorie.enum, ['sait', 'hesite', 'confond', 'ne_sait_pas'])
for (const a of ['cua_extraire', 'cua_preamorce', 'cua_juger']) {
  assert.ok(SCHEMAS_CUA[a], a)
  assert.ok(MAX_TOKENS_CUA[a] > 0, a)
}
assert.ok(MAX_TOKENS_CUA.cua_propositions >= 8000)
const msg2 = messageCua({
  titre: 't', objectif: 'o', criteres: 'c',
  notions: [{ id: 'n1', libelle: 'Noyau', cle: true }],
  comptages: { n1: { sait: 2, hesite: 3, confond: 9, ne_sait_pas: 6 } },
  freins: 'Peu de lien avec le métier',
})
for (const attendu of ['Noyau', 'confond : 9', 'Peu de lien avec le métier']) assert.ok(msg2.includes(attendu), attendu)
const msg3 = messageCua({
  titre: 't', objectif: 'o', criteres: 'c', au: [],
  notions: [{ id: 'n1', libelle: 'Noyau', cle: true }],
  comptages: { n1: { sait: 2, hesite: 3, confond: 9, ne_sait_pas: 6 } },
  notes: { n1: 'Ils parlent de « boule »' },
})
assert.ok(msg3.includes("note de l'enseignant : Ils parlent de « boule »"), 'notes du comptage')
assert.ok(/ancrage/i.test(systemCua('cua_propositions', '')))
assert.ok(/entre crochets/.test(systemCua('cua_propositions', '')), 'prompt : ids entre crochets')
assert.ok(msg2.includes('[n1] Noyau'), 'id de notion avant le libellé')
const juge = systemCua('cua_juger', '')
assert.ok(juge && /conviendrait à une autre classe/.test(juge))
assert.ok(/\bid\b/.test(juge))
for (const a of ['cua_extraire', 'cua_preamorce', 'cua_juger']) {
  const s = systemCua(a, '')
  assert.ok(s && !/raisonnables|\bAR\b/.test(s), a)
}
assert.deepEqual(Object.keys(SCHEMAS_CUA.cua_juger.properties), ['verdicts'])
assert.deepEqual(SCHEMAS_CUA.cua_preamorce.properties.items.items.properties.mode_reponse.enum, ['oral', 'ardoise', 'dessin', 'designation'])

// generate.js importe _auth.js, qui crée un client Supabase : valeurs factices, aucun appel réseau.
process.env.SUPABASE_URL ||= 'http://localhost:0'
process.env.SUPABASE_ANON_KEY ||= 'test'
const { buildUserMessage, messageErreurTroncature } = await import('../api/generate.js')
const msgPre = buildUserMessage('cua_preamorce', {
  niveau: 'S4', type_enseignement: 'qualifiant', matiere: 'Électricité', objectif: 'Câbler un circuit',
  notions: [{ id: 'n1', libelle: 'Noyau', cle: true }], description: 'd',
})
for (const a of ['S4', 'qualifiant', 'Électricité', 'Câbler un circuit']) assert.ok(msgPre.includes(a), a)
assert.ok(/Réduisez le nombre de choix/.test(messageErreurTroncature('creer_sequence')))
for (const a of ['cua_extraire', 'cua_preamorce', 'cua_juger', 'cua_propositions']) {
  assert.ok(!/Réduisez/.test(messageErreurTroncature(a)) && /incompl/.test(messageErreurTroncature(a)), a)
}

console.log('test-cua : OK')
