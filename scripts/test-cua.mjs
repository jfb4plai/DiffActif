/** Tests de la séquence CUA (sans appel IA) : node scripts/test-cua.mjs */
import assert from 'node:assert/strict'
import { assemblerSequence, avecCriteres, piliersComplets } from '../src/lib/cua.js'
import { systemPreamorce } from '../api/_singularite.js'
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

// CUA 3.0 : référentiel, validation, prompt.
import { CONSIDERATIONS_CUA30, CODES_CUA30, NIVEAUX_BLOOM, nettoyerCua30, validerCua30, blocReferentielCua30 } from '../src/lib/cua30.js'
assert.equal(CONSIDERATIONS_CUA30.length, 35)
assert.equal(new Set(CODES_CUA30).size, 35)
assert.equal(NIVEAUX_BLOOM.length, 6)
{
  const ok = (pilier, code) => ({ id: pilier, pilier, considerations: [code], bloom: 'appliquer', acces_ebs: 'Consigne dite et écrite' })
  assert.deepEqual(validerCua30([ok('engagement', '7.3'), ok('representation', '1.2'), ok('action_expression', '6.4')]), [])
  // code d'un autre principe, inconnu, absent, bloom inconnu, accès vide
  assert.deepEqual(validerCua30([ok('engagement', '2.5')]), ['engagement'])
  assert.deepEqual(validerCua30([ok('engagement', '9.9')]), ['engagement'])
  assert.deepEqual(validerCua30([{ ...ok('engagement', '7.1'), considerations: [] }]), ['engagement'])
  assert.deepEqual(validerCua30([{ ...ok('engagement', '7.1'), bloom: 'retenir' }]), ['engagement'])
  assert.deepEqual(validerCua30([{ ...ok('engagement', '7.1'), acces_ebs: ' ' }]), ['engagement'])
}
const itemsRep = SCHEMAS_CUA.cua_propositions.properties.representation.items
for (const champ of ['considerations', 'bloom', 'acces_ebs']) assert.ok(itemsRep.required.includes(champ), champ)
assert.equal(itemsRep.properties.considerations.items.enum.length, 35)
const sys = systemCua('cua_propositions', '')
for (const attendu of ['7.3', '2.5', '5.3', 'bloom', 'Fédération Wallonie-Bruxelles', 'acces_ebs']) assert.ok(sys.includes(attendu), attendu)
assert.ok(blocReferentielCua30().includes('8.2'))
assert.ok(!/raisonnables/i.test(sys))
for (const attendu of ['atouts', 'Agentivité', 'écrit n\'est ni la voie normale']) assert.ok(sys.includes(attendu), attendu)
assert.ok(systemPreamorce('').includes('ce que les élèves connaissent'))
{
  const lot = { representation: [{ id: 'r0', pilier: 'representation', considerations: ['1.2', '2.5', '8.3', '1.2'], bloom: 'creer', acces_ebs: 'x' },
    { id: 'r1', pilier: 'representation', considerations: ['8.3'], bloom: 'creer', acces_ebs: 'x' }] }
  const net = nettoyerCua30(lot)
  assert.deepEqual(net.representation[0].considerations, ['1.2', '2.5'])
  assert.deepEqual(validerCua30(net), ['r1'])
}
console.log('cua30 : OK')

// Qualité du lot : progression de Bloom, sens (7.4), répétitions, relecture.
{
  const { validerProgression, validerSens, detecterRepetitions } = await import('../src/lib/qualiteLot.js')
  const prog = (...niveaux) => niveaux.map((bloom) => ({ bloom, tache: 'Tâche concrète' }))
  const SENS = 'Dans la vie de tous les jours, beaucoup de gens croient ceci, et le comprendre aide à mieux choisir.'
  const p = (id, over = {}) => ({ id, titre: id, description: `démarche ${id} singulière`, bloom: 'analyser', progression: prog('memoriser', 'comprendre', 'analyser'), sens: SENS, ancrage: { notion_id: 'n1', categorie: 'ne_sait_pas', effet: `effet propre ${id}` }, ...over })

  assert.deepEqual(validerProgression([p('a'), p('b')]), [])
  const pb = (over) => validerProgression([p('a'), p('b'), p('c', over)]).map((x) => x.id)
  assert.deepEqual(pb({ progression: prog('analyser') }), ['c'])
  assert.deepEqual(pb({ progression: prog('analyser', 'comprendre', 'analyser') }), ['c'])
  assert.deepEqual(pb({ progression: prog('comprendre', 'comprendre') }), ['c'])
  assert.deepEqual(pb({ progression: prog('memoriser', 'comprendre'), bloom: 'comprendre' }), ['c'])
  assert.deepEqual(pb({ bloom: 'creer' }), ['c'])
  assert.deepEqual(pb({ progression: [{ bloom: 'xx', tache: 't' }, { bloom: 'analyser', tache: 't' }] }), ['c'])
  assert.deepEqual(pb({ progression: undefined }), ['c'])

  assert.deepEqual(validerSens([p('a')]), [])
  assert.deepEqual(validerSens([p('a', { sens: '' }), p('b', { sens: 'Utile.' })]).map((x) => x.id), ['a', 'b'])

  const notions = [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }]
  const dist = [
    'Comparer une cellule bactérienne et une cellule animale au microscope',
    'Classer des étiquettes sur le tableau selon la présence du noyau',
    'Raconter une histoire de pandémie pour introduire les microbes',
    'Dessiner un schéma muet des deux types de cellules',
    'Enregistrer une explication orale sur tablette',
    'Débattre sur une ligne : les microbes sont-ils tous dangereux',
  ]
  const lotDistinct = dist.map((e, i) => p(`p${i}`, { titre: `Titre ${i}`, description: `Démarche numéro ${i} : ${e}`, ancrage: { notion_id: ['n1', 'n2', 'n3'][i % 3], categorie: 'ne_sait_pas', effet: e } }))
  assert.deepEqual(detecterRepetitions(lotDistinct, notions), [])
  // effets trop proches
  const proche = [...lotDistinct, p('x', { titre: 'Autre', description: 'Autre démarche sans rapport', ancrage: { notion_id: 'n2', categorie: 'ne_sait_pas', effet: dist[0] + ' encore' } })]
  assert.deepEqual(detecterRepetitions(proche, notions).map((r) => r.id), ['x'])
  // même ouverture trois fois
  const ouv = ['Aucun élève ne sait situer le noyau', 'Aucun élève ne sait nommer une paroi', 'Aucun élève ne sait comparer deux tailles'].map((e, i) => p(`o${i}`, { titre: `T${i}`, description: ['Observation microscopique libre', 'Tri sur tableau blanc', 'Maquette en carton'][i], ancrage: { notion_id: ['n1', 'n2', 'n3'][i], categorie: 'ne_sait_pas', effet: e } }))
  assert.deepEqual(detecterRepetitions(ouv, notions).map((r) => r.id), ['o2'])
  // une notion portant 4 propositions
  const cap = dist.slice(0, 4).map((e, i) => p(`c${i}`, { titre: `T${i}`, description: `Démarche ${i} : ${e}`, ancrage: { notion_id: 'n1', categorie: 'ne_sait_pas', effet: e } }))
  assert.deepEqual(detecterRepetitions(cap, notions).map((r) => r.id), ['c3'])
  assert.deepEqual(detecterRepetitions(cap, [{ id: 'n1' }]), [])

  // prompts et schéma
  const sys2 = systemCua('cua_propositions', '')
  for (const attendu of ['7.4', 'vie quotidienne', 'idées répandues', 'portée humaine', 'Progression de Bloom', 'Pas de répétition', 'Pas d\'ambiguïté', 'Retour sur le lot précédent']) assert.ok(sys2.includes(attendu), attendu)
  assert.ok(!/raisonnables/i.test(sys2))
  const it = SCHEMAS_CUA.cua_propositions.properties.representation.items
  for (const champ of ['progression', 'sens']) assert.ok(it.required.includes(champ), champ)
  assert.deepEqual(it.properties.progression.items.properties.bloom.enum, ['memoriser', 'comprendre', 'appliquer', 'analyser', 'evaluer', 'creer'])
  assert.ok(SCHEMAS_CUA.cua_relire && MAX_TOKENS_CUA.cua_relire > 0)
  assert.ok(systemCua('cua_relire', '').includes('a_regenerer'))
  const msg = messageCua({ titre: 't', objectif: 'o', criteres: 'c', precedent: { a: 1 }, retours: [{ id: 'x-1', motif: 'répétitif' }] })
  assert.ok(msg.includes('x-1 : répétitif'))
  assert.ok(!messageCua({ titre: 't', objectif: 'o', criteres: 'c' }).includes('Retour sur le lot'))
  console.log('qualite-lot : OK')
}

// Niveau exigé lu dans le verbe de l'objectif.
{
  const { niveauDepuisObjectif } = await import('../src/lib/cua30.js')
  assert.equal(niveauDepuisObjectif("Distinguer une cellule eucaryote d'une cellule procaryote"), 'analyser')
  assert.equal(niveauDepuisObjectif('Évaluer une solution'), 'evaluer')
  assert.equal(niveauDepuisObjectif('Expliquer puis comparer'), 'comprendre')
  assert.equal(niveauDepuisObjectif('Découvrir les microbes'), undefined)
  assert.ok(messageCua({ titre: 't', objectif: 'Distinguer a et b', criteres: 'c' }).includes('(niveau_vise) : analyser'))
  console.log('niveau-objectif : OK')
}

// Modèle et réglages par action.
{
  const { parametresCua } = await import('../api/_cua.js')
  const r = parametresCua('cua_relire')
  assert.equal(r.corps.model, 'claude-sonnet-5-5')
  assert.deepEqual(r.corps.thinking, { type: 'adaptive' })
  assert.equal(r.corps.output_config.effort, 'medium')
  assert.ok(r.corps.output_config.format.schema && r.corps.max_tokens >= 8000 && r.corps.fallbacks === 'default')
  assert.ok(r.entetes['anthropic-beta'])
  for (const a of ['cua_propositions', 'creer_sequence']) {
    assert.equal(parametresCua(a).corps.model, 'claude-sonnet-5-5', a)
    assert.ok(parametresCua(a).corps.max_tokens >= 8000, a)
  }
  for (const a of ['cua_questions', 'cua_extraire', 'cua_preamorce', 'cua_juger']) {
    assert.equal(parametresCua(a).corps.model, 'claude-sonnet-5-5', a)
    assert.ok(parametresCua(a).corps.max_tokens >= 3000, a)
  }
  assert.ok(parametresCua('creer_sequence').corps.output_config.format.schema.properties.etapes)
  console.log('parametres : OK')
}

// Vérification des faits : action distincte, sur Sonnet.
{
  const { parametresCua } = await import('../api/_cua.js')
  const r = parametresCua('cua_verifier')
  assert.equal(r.corps.model, 'claude-sonnet-5-5')
  assert.ok(r.corps.output_config.format.schema.properties.erreurs && r.corps.max_tokens >= 8000)
  const sys = systemCua('cua_verifier', '')
  for (const attendu of ['exactitude des faits', 'une par une', 'TOUTES les erreurs']) assert.ok(sys.includes(attendu), attendu)
  console.log('verification-faits : OK')
}

// Préamorce : la réponse grandit avec le nombre de notions (huit observées, coupées à 2000 tokens).
{
  const { parametresCua } = await import('../api/_cua.js')
  assert.ok(parametresCua('cua_preamorce').corps.max_tokens >= 10000)
  console.log('preamorce-taille : OK')
}

// Adaptation des supports : même modèle et même effort que la CUA, budget qui couvre la réflexion.
{
  const { parametresCua } = await import('../api/_cua.js')
  for (const a of ['creer_sequence', 'appliquer_au', 'adapter_activite', 'verifier_exercice']) {
    const { corps } = parametresCua(a)
    assert.equal(corps.model, 'claude-sonnet-5-5', a)
    assert.equal(corps.output_config.effort, 'medium', a)
    assert.ok(corps.max_tokens >= 8000, a)
  }
  console.log('supports-effort : OK')
}
