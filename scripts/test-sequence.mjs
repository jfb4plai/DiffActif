/** Contrôle de la séquence finale : durée calculée par l'app, faits vérifiés par l'IA. */
import assert from 'node:assert/strict'
import { composerSequence, depassements, genererSequence } from '../src/lib/boucleSequence.js'
import { parametresCua, messageCua } from '../api/_cua.js'

const etape = (seance, minutes, titre = 'T') => ({ seance, minutes, titre, contenu: `Contenu ${titre}` })
const context = { objectif: 'Distinguer', nb_seances: '2', duree_seance: '50' }
const juste = JSON.stringify({ etapes: [etape(1, 25, 'A'), etape(1, 25, 'B'), etape(2, 50, 'C')], vigilance: ['Prévoir les lames'] })
const longue = JSON.stringify({ etapes: [etape(1, 30, 'A'), etape(1, 30, 'B'), etape(2, 50, 'C')], vigilance: [] })
const SANS = JSON.stringify({ erreurs: [] })

/** Faux appel : réponses servies dans l'ordre, par action. */
function faux(reponses) {
  const vus = []
  const appeler = async (action, ctx) => {
    vus.push([action, ctx])
    const r = reponses[action].shift()
    if (r instanceof Error) throw r
    return r
  }
  return { appeler, vus }
}
const coupee = () => Object.assign(new Error('coupée'), { code: 'troncature' })

assert.deepEqual(depassements([etape(1, 25), etape(1, 25), etape(2, 50)], '2', '50'), [])
assert.match(depassements([etape(1, 30), etape(1, 30)], '2', '50')[0], /Séance 1 : 60 minutes prévues pour 50/)

const texte = composerSequence([etape(1, 25, 'A'), etape(2, 50, 'C')], ['Prévoir les lames'])
for (const attendu of ['Séance 1', 'Étape 1 : A (25 min)', 'Séance 2', 'Étape 2 : C (50 min)', 'Points de vigilance', 'Prévoir les lames']) assert.ok(texte.includes(attendu), attendu)

// Séquence juste : un seul appel de génération, aucune alerte, faits vérifiés.
{
  const f = faux({ creer_sequence: [juste], cua_verifier: [SANS] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.deepEqual(r.alertes, [])
  assert.equal(r.faitsVerifies, true)
  assert.equal(f.vus.length, 2)
  assert.equal(f.vus[1][1].lot.sequence[0].id, 'etape-1')
}

// Trop longue : régénérée une fois avec le motif.
{
  const f = faux({ creer_sequence: [longue, juste], cua_verifier: [SANS, SANS] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.deepEqual(r.alertes, [])
  assert.match(f.vus[2][1].retour_sequence.motifs.join(' '), /60 minutes/)
}

// Toujours trop longue et fausse : livrée avec les alertes, jamais bloquée.
{
  const faute = JSON.stringify({ erreurs: [{ id: 'etape-2', phrase: 'noyau visible', correction: 'Il faut un colorant.', gravite: 'fausse' }] })
  const f = faux({ creer_sequence: [longue, longue], cua_verifier: [faute, faute] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.ok(r.alertes.some((a) => /60 minutes/.test(a)))
  assert.ok(r.alertes.some((a) => a.includes('Étape 2') && a.includes('Il faut un colorant.')))
}

// Une simple nuance est montrée sans relancer la génération.
{
  const nuance = JSON.stringify({ erreurs: [{ id: 'etape-1', phrase: 'p', correction: 'c', gravite: 'a_nuancer' }] })
  const f = faux({ creer_sequence: [juste], cua_verifier: [nuance] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.equal(r.alertes.length, 1)
  assert.equal(f.vus.length, 2)
}

// La reprise plus mauvaise ou coupée ne remplace pas la première version.
{
  const f = faux({ creer_sequence: [longue, coupee()], cua_verifier: [SANS] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.ok(r.texte.includes('(30 min)') && r.alertes.length === 1)
}

// Vérification impossible : dit clairement, sans perdre la séquence.
{
  const f = faux({ creer_sequence: [juste], cua_verifier: [coupee()] })
  const r = await genererSequence({ appeler: f.appeler, context })
  assert.equal(r.faitsVerifies, false)
}

// Deux réponses illisibles : erreur claire.
{
  const f = faux({ creer_sequence: ['pas du JSON', '{"etapes":[]}'], cua_verifier: [] })
  await assert.rejects(genererSequence({ appeler: f.appeler, context }), /illisible/)
}

assert.ok(parametresCua('creer_sequence').corps.output_config.format.schema.properties.etapes)
assert.match(messageCua({ ...context, titre: 't' }), /Durée d'une séance : 50 minutes/)

console.log('test-sequence : OK')
