/** Fiche et vérification des acquis : contrôles faits par le code autour des appels IA (appels simulés). */
import assert from 'node:assert/strict'
import { genererSupports, niveauxAttendus, LIMITE_CHAPITRE } from '../src/lib/boucleSupport.js'
import { parametresCua, systemCua, SCHEMAS_CUA } from '../api/_cua.js'
import { SCHEMA_SUPPORT, SCHEMA_VERIFICATION } from '../api/_supportSchema.js'

// api/generate.js crée son client Supabase à l'import : valeurs factices, aucun appel réseau.
process.env.VITE_SUPABASE_URL ||= 'http://localhost'
process.env.VITE_SUPABASE_ANON_KEY ||= 'factice'
const { buildUserMessage } = await import('../api/generate.js')

const bloc = (type, e = {}) => ({ type, texte: '', items: [], colonnes: [], nombre: 0, ...e })
const fiche = (texte = 'Je sais **nommer** les parties d\'une plante.') => ({
  titre: 'La plante', matiere: 'Sciences',
  activites: [{ titre: 'Je découvre', consignes: [{ verbe: 'Lis', texte: 'les idées.' }], blocs: [bloc('puces', { items: [texte, 'La racine boit l\'eau.'] })] }],
})
const partie = (niveau) => ({
  niveau, titre: `Partie ${niveau}`, consigne: { verbe: 'Coche', texte: 'la réponse.' },
  questions: [{ type: 'choix', enonce: 'Qui boit ?', options: ['racine', 'fleur'], lignes: [], colonnes: [] }],
  reponses: ['racine'], remediation: 'Observer une plante.',
})
const verif = (...niveaux) => ({ parties: niveaux.map(partie) })
const JUSTE = JSON.stringify(fiche()), OK = JSON.stringify(verif('memoriser', 'comprendre')), SANS = JSON.stringify({ erreurs: [] })

const context = {
  chapitre: 'La racine boit l\'eau. La tige porte les feuilles.', objectif: 'Expliquer le rôle des parties d\'une plante',
  criteres: 'Je sais nommer les parties d\'une plante', bloom: 'comprendre', choix: [], au: ['Consigne dite et écrite'],
  niveau: 'secondaire_inf', type_enseignement: 'general', matiere: 'Sciences',
}
function faux(reponses) {
  const vus = []
  const appeler = async (action, ctx) => {
    vus.push([action, ctx])
    const r = reponses[action].shift()
    if (r instanceof Error) throw r
    return r
  }
  return { appeler, vus, nb: (a) => vus.filter(([x]) => x === a).length }
}
const coupee = () => Object.assign(new Error('coupée'), { code: 'troncature' })
const jouer = async (reponses, ctx = context) => {
  const f = faux(reponses)
  return { ...(await genererSupports({ appeler: f.appeler, context: ctx })), f }
}

assert.deepEqual(niveauxAttendus('memoriser'), ['memoriser'])
assert.deepEqual(niveauxAttendus('comprendre'), ['memoriser', 'comprendre'])
assert.equal(niveauxAttendus('creer').at(-1), 'evaluer')
assert.deepEqual(niveauxAttendus(undefined), ['memoriser', 'comprendre'])
console.log('niveaux : OK')

// Tout juste : un appel par action, aucune alerte.
{
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [OK], support_verifier: [SANS] })
  assert.deepEqual(r.alertes, [])
  assert.equal(r.faitsVerifies, true)
  assert.equal(r.f.vus.length, 3)
  assert.deepEqual(Object.keys(r.f.vus.at(-1)[1].lot), ['fiche', 'verification'])
}
console.log('nominal : OK')

// Niveau manquant ou au-dessus du niveau visé : une seule régénération, avec le motif.
for (const mauvaise of [verif('memoriser'), verif('memoriser', 'comprendre', 'analyser')]) {
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [JSON.stringify(mauvaise), OK], support_verifier: [SANS] })
  assert.equal(r.f.nb('verification_acquis'), 2)
  assert.ok(r.f.vus.filter(([a]) => a === 'verification_acquis')[1][1].retour.motifs.length)
  assert.deepEqual(r.alertes, [])
}
{
  const bas = JSON.stringify(verif('memoriser'))
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [bas, bas], support_verifier: [SANS] })
  assert.equal(r.f.nb('verification_acquis'), 2)
  assert.match(r.alertes.join(), /Comprendre/)
}
console.log('bloom : OK')

// Critère de réussite absent de la fiche : une reprise, puis alerte.
{
  const sans = JSON.stringify(fiche('La tige porte les feuilles.'))
  const r = await jouer({ support_eleve: [sans, sans], verification_acquis: [OK], support_verifier: [SANS] })
  assert.equal(r.f.nb('support_eleve'), 2)
  assert.match(r.alertes.join(), /critère de réussite/i)
}
console.log('criteres : OK')

// Erreur de fait : montrée, texte inchangé.
{
  const faute = JSON.stringify({ erreurs: [{ id: 'activite-1', phrase: 'La racine boit', correction: 'Elle absorbe.', gravite: 'fausse' }] })
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [OK], support_verifier: [faute] })
  assert.match(r.alertes.join(), /Activité 1.*Elle absorbe/)
  assert.deepEqual(r.fiche, fiche())
}
// Entrée écartée par le relecteur lui-même : pas d'alerte.
{
  const rien = JSON.stringify({ erreurs: [{ id: 'activite-1', phrase: 'Exact', correction: 'Rien à changer.', gravite: 'a_nuancer', retenue: false }] })
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [OK], support_verifier: [rien] })
  assert.doesNotMatch(r.alertes.join(), /Rien à changer/)
  assert.equal(r.faitsVerifies, true)
}
// Une erreur dite « fausse » reste montrée même si elle est marquée non retenue.
{
  const faux = JSON.stringify({ erreurs: [{ id: 'activite-1', phrase: 'La racine boit', correction: 'Elle absorbe.', gravite: 'fausse', retenue: false }] })
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [OK], support_verifier: [faux] })
  assert.match(r.alertes.join(), /Elle absorbe/)
}
// Vérificateur en échec (coupure ou panne) : la fiche est rendue avec un avertissement.
for (const panne of [coupee(), new Error('réseau')]) {
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [OK], support_verifier: [panne] })
  assert.equal(r.faitsVerifies, false)
  assert.match(r.alertes.join(), /relisez/i)
  assert.ok(r.fiche)
}
console.log('faits : OK')

// Vérification impossible deux fois : la fiche reste ; fiche impossible deux fois : erreur claire.
{
  const r = await jouer({ support_eleve: [JUSTE], verification_acquis: [coupee(), 'pas du json'], support_verifier: [SANS] })
  assert.equal(r.verification, null)
  assert.match(r.alertes.join(), /vérification des acquis/i)
  await assert.rejects(jouer({ support_eleve: [coupee(), coupee()], verification_acquis: [OK], support_verifier: [] }), /Réessayez/)
}
console.log('echecs : OK')

// Chapitre trop long ou vide : refus sans aucun appel.
for (const [chapitre, motif] of [['a'.repeat(LIMITE_CHAPITRE + 1), /Découpez/], ['  ', /chapitre/i]]) {
  const f = faux({})
  await assert.rejects(genererSupports({ appeler: f.appeler, context: { ...context, chapitre } }), motif)
  assert.equal(f.vus.length, 0)
}
console.log('chapitre : OK')

// Côté serveur : mêmes réglages que la CUA, schémas fermés, chapitre et critères transmis.
for (const [action, schema] of [['support_eleve', SCHEMA_SUPPORT], ['verification_acquis', SCHEMA_VERIFICATION]]) {
  assert.equal(SCHEMAS_CUA[action], schema)
  const { corps } = parametresCua(action)
  assert.equal(corps.model, 'claude-sonnet-5-5')
  assert.ok(corps.max_tokens >= 10000)
  assert.match(systemCua(action, 'BASE'), /absent du chapitre/)
  assert.match(systemCua(action, 'BASE'), /se suffit à elle-même/)
  assert.match(systemCua(action, 'BASE'), /deviner la réponse/)
  const message = buildUserMessage(action, { ...context, retour: { precedent: { x: 1 }, motifs: ['MOTIF-A-CORRIGER'] } })
  for (const attendu of ['La tige porte les feuilles', context.criteres, context.objectif, 'MOTIF-A-CORRIGER']) assert.ok(message.includes(attendu), attendu)
}
assert.match(buildUserMessage('verification_acquis', context), /Mémoriser, Comprendre/)
console.log('serveur : OK')
