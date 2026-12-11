/**
 * Test réel : on mesure si deux classes fictives reçoivent des propositions plus
 * différentes AVEC préamorce que SANS.
 * Indicatif seulement : 1 échantillon non déterministe, mesure lexicale, marge
 * mince et sans estimation du bruit. Un OK n'est pas une preuve ; la relecture
 * humaine des titres reste le vrai contrôle.
 * node scripts/test-singularite-reel.mjs   (ou npm run test:singularite-reel)
 *
 * Consomme des tokens : 4 appels. Hors de tout test par défaut.
 */
import { readFileSync } from 'node:fs'
import { SCHEMAS_CUA, systemCua, messageCua, MAX_TOKENS_CUA } from '../api/_cua.js'
import { validerAncrage } from '../src/lib/singularite.js'
import { lotBienForme } from '../src/lib/singularite.js'
import { NOTIONS, CLASSES } from './fixtures/classes-fictives.mjs'

const racine = new URL('../', import.meta.url)
const key = readFileSync(new URL('.env', racine), 'utf8').match(/^ANTHROPIC_API_KEY=(.+)$/m)?.[1]?.trim()
if (!key) { console.error('ANTHROPIC_API_KEY absente de .env'); process.exit(1) }

// Copie fidèle, abrégée, de antiClaudisation de api/generate.js
const ANTI = `
RÈGLES D'ÉCRITURE ABSOLUES :
- Tu écris directement, sans introduction autour.
- Jamais de : "Voici", "Bien sûr", "Certainement", "Il est important de noter", "En conclusion", "N'hésitez pas".
- Jamais de preamble qui reformule la demande, jamais de formule de fermeture.
- Registre : collègue enseignant expérimenté, pas consultant IA.`

const base = 'Tu es un conseiller pédagogique FWB spécialisé en différenciation pédagogique et inclusion scolaire.\nContexte : secondaire, activité de classe, matière : sciences.'

async function appeler(context) {
  const t0 = Date.now()
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: MAX_TOKENS_CUA.cua_propositions,
      system: `${systemCua('cua_propositions', base)}\n${ANTI}`,
      messages: [{ role: 'user', content: `${messageCua(context)}\nPropose les 3 options pour chacun des 3 principes.` }],
      output_config: { format: { type: 'json_schema', schema: SCHEMAS_CUA.cua_propositions } },
    }),
  })
  if (!resp.ok) {
    console.error('HTTP', resp.status, JSON.stringify(await resp.json(), null, 2))
    process.exit(2)
  }
  const data = await resp.json()
  console.log(`  appel ${((Date.now() - t0) / 1000).toFixed(1)} s · ${data.usage?.output_tokens} tokens · stop: ${data.stop_reason}`)
  const lot = JSON.parse(data.content.find((b) => b.type === 'text').text)
  const out = {}
  for (const p of Object.keys(lot)) out[p] = lot[p].map((x, i) => ({ ...x, pilier: p, id: `${p}-${i}` }))
  return out
}

const mots = (lot) => new Set(
  Object.values(lot).flat().flatMap((p) => `${p.titre} ${p.description}`.toLowerCase().match(/[\p{L}]+/gu) ?? [])
    .filter((w) => w.length > 3),
)
function divergence(a, b) {
  const A = mots(a), B = mots(b)
  const inter = [...A].filter((w) => B.has(w)).length
  const union = new Set([...A, ...B]).size
  return 1 - inter / union
}

const CAVEAT = 'Indicatif : 1 échantillon non déterministe, mesure lexicale ; la relecture humaine des titres reste le vrai contrôle.'
const lots = {}
for (const [nom, c] of Object.entries(CLASSES)) {
  const sans = { titre: c.titre, objectif: c.objectif, criteres: c.criteres, nb_seances: c.nb_seances, effectif: c.effectif, materiel: c.materiel, description: c.description }
  const avec = { ...sans, notions: NOTIONS, comptages: c.comptages, mots_obstacles: c.mots_obstacles, freins: c.freins }
  lots[nom] = { avec: await appeler(avec), sans: await appeler(sans) }
}

const [n1, n2] = Object.keys(CLASSES)
const divAvec = divergence(lots[n1].avec, lots[n2].avec)
const divSans = divergence(lots[n1].sans, lots[n2].sans)

for (const nom of Object.keys(CLASSES)) {
  for (const cond of ['avec', 'sans']) {
    console.log(`\n== ${nom} (fictive) — ${cond} préamorce`)
    for (const p of Object.values(lots[nom][cond]).flat()) console.log(`  [${p.id}] ${p.titre}`)
  }
}
console.log(`\ndivergence AVEC préamorce : ${divAvec.toFixed(3)}`)
console.log(`divergence SANS préamorce : ${divSans.toFixed(3)}`)
console.log(`marge (AVEC − SANS)       : ${(divAvec - divSans).toFixed(3)}`)
console.log(CAVEAT)

const echecs = []
for (const nom of Object.keys(CLASSES)) {
  for (const cond of ['avec', 'sans']) {
    if (!lotBienForme(lots[nom][cond])) echecs.push(`${nom} ${cond} : pas 3 propositions par pilier`)
  }
  const mauvais = validerAncrage(lots[nom].avec, NOTIONS, CLASSES[nom].comptages)
  if (mauvais.length) {
    echecs.push(`${nom} : ancrage invalide pour ${mauvais.join(', ')}`)
    for (const p of Object.values(lots[nom].avec).flat().filter((q) => mauvais.includes(q.id))) {
      console.log(`  diag ${p.id} : ${JSON.stringify(p.ancrage)}`)
    }
  }
}
if (!(divAvec > divSans)) echecs.push(`divergenceAvec (${divAvec.toFixed(3)}) <= divergenceSans (${divSans.toFixed(3)})`)

if (echecs.length) { console.log('\nÉCHEC :\n  ' + echecs.join('\n  ') + `\n${CAVEAT}`); process.exit(1) }
console.log(`\nOK — ${CAVEAT}`)
