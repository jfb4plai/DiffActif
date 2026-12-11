import { PILIERS_CUA } from './cua.js'
import { comptagesMiroir, lotBienForme, validerAncrage } from './singularite.js'

/** JSON.parse tolérant aux clôtures ```json ; renvoie null si illisible. */
function lireJson(texte) {
  try {
    const t = String(texte).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    return JSON.parse(t)
  } catch {
    return null
  }
}

/** Pose `pilier` et `id` (`${pilier}-${index}`) sur chaque proposition ; renvoie un nouveau lot, ou null si illisible. */
function poserIds(lot) {
  if (!lot || typeof lot !== 'object' || Array.isArray(lot)) return null
  const out = {}
  for (const { id: pilier } of PILIERS_CUA) {
    const liste = lot[pilier]
    if (!Array.isArray(liste)) return null
    if (liste.some((p) => !p || typeof p !== 'object')) return null
    out[pilier] = liste.map((p, i) => ({ ...p, pilier, id: `${pilier}-${i}` }))
  }
  return out
}

const lotLisible = (texte) => {
  const lot = poserIds(lireJson(texte))
  return lot && lotBienForme(lot) ? lot : null
}

/**
 * Boucle d'ancrage et de contre-épreuve : lot réel ancré sur les comptages, puis lot miroir
 * jugé par `cua_juger`. Verdict absent = « interchangeable » (fail closed).
 * Les erreurs de `appeler` remontent telles quelles.
 */
export async function genererSingulier({ appeler, context, notions, comptages, essaisMax = 2 }) {
  let interchangeables = []
  for (let essai = 0; essai <= essaisMax; essai++) {
    interchangeables = []
    const reel = lotLisible(await appeler('cua_propositions', context))
    if (!reel) continue
    if (validerAncrage(reel, notions, comptages).length > 0) continue

    const miroir = lotLisible(
      await appeler('cua_propositions', { ...context, comptages: comptagesMiroir(notions, comptages) }),
    )
    if (!miroir) continue

    const jugement = lireJson(await appeler('cua_juger', { reel, miroir }))
    if (!jugement || !Array.isArray(jugement.verdicts)) continue

    const verdicts = new Map(jugement.verdicts.map((v) => [v?.id, v?.verdict]))
    interchangeables = Object.values(reel).flat()
      .map((p) => p.id)
      .filter((id) => verdicts.get(id) !== 'depend')
    if (interchangeables.length === 0) return { statut: 'ok', propositions: reel, interchangeables: [] }
  }
  return { statut: 'echec', propositions: null, interchangeables }
}
