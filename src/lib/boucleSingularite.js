import { PILIERS_CUA } from './cua.js'
import { nettoyerCua30, niveauDepuisObjectif, validerCua30 } from './cua30.js'
import { comptagesMiroir, lotBienForme, validerAncrage } from './singularite.js'
import { detecterRepetitions, validerProgression, validerSens } from './qualiteLot.js'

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
    // Le modèle en écrit parfois une quatrième : on garde les trois premières plutôt que de tout refaire.
    out[pilier] = liste.slice(0, 3).map((p, i) => ({ ...p, pilier, id: `${pilier}-${i}` }))
  }
  return out
}

const lotLisible = (texte) => {
  const lot = poserIds(lireJson(texte))
  return lot && lotBienForme(lot) ? lot : null
}

/** Une réponse coupée (code « troncature ») compte comme une tentative ratée ; toute autre erreur remonte. */
async function appelerOuTroncature(appeler, action, context) {
  try {
    return await appeler(action, context)
  } catch (e) {
    if (e?.code === 'troncature') return null
    throw e
  }
}

const avecMotif = (ids, motif) => ids.map((id) => ({ id, motif }))

/** Défauts déterministes d'un lot réel, avec le motif à transmettre à la régénération. */
function defauts(reel, notions, comptages, niveauVise) {
  return [
    ...avecMotif(validerAncrage(reel, notions, comptages), "l'ancrage doit citer une notion et une catégorie dont le comptage est supérieur à zéro, avec un effet renseigné"),
    ...avecMotif(validerCua30(reel), 'codes CUA 3.0 du principe (1 à 3), niveau de Bloom et ligne d\'accès obligatoires'),
    ...validerProgression(reel, niveauVise),
    ...validerSens(reel),
    ...detecterRepetitions(reel, notions),
  ]
}

/** Régénération ciblée : seules les propositions refusées sont prises dans le nouveau lot. */
function fusionner(precedent, nouveau, liste) {
  const refuses = new Set(liste.map((r) => r.id))
  return Object.fromEntries(Object.entries(nouveau).map(([pilier, props]) => [
    pilier, props.map((p, i) => (refuses.has(p.id) ? p : precedent[pilier][i])),
  ]))
}

/** Reporte sur chaque proposition la remarque ou l'erreur de relecture que l'enseignant doit vérifier. */
function avecAvis(lot, avisDuLot) {
  return Object.fromEntries(Object.entries(lot).map(([pilier, props]) => [
    pilier,
    props.map((p) => {
      const avis = avisDuLot.get(JSON.stringify(p))
      return {
        ...p,
        ...(avis?.a_relire ? { a_relire: avis.a_relire } : {}),
        ...(avis?.erreur_signalee ? { erreur_signalee: avis.erreur_signalee } : {}),
      }
    }),
  ]))
}

/** Un seul retour par proposition : le premier défaut rencontré, les suivants sont corrigés au passage. */
function dedoublonner(liste) {
  const vus = new Map()
  for (const d of liste) vus.set(d.id, vus.has(d.id) ? `${vus.get(d.id)} ; ${d.motif}` : d.motif)
  return [...vus.entries()].map(([id, motif]) => ({ id, motif }))
}

/**
 * Boucle d'ancrage et de contre-épreuve : lot réel ancré sur les comptages, contrôles de qualité
 * (progression, sens, répétitions), relecture des cas ambigus et vérification des faits, puis lot miroir jugé par `cua_juger`.
 * Quand des propositions sont refusées, la tentative suivante reçoit le lot et la liste des
 * propositions à remplacer avec leur défaut (régénération ciblée).
 * Verdict absent = « interchangeable » (fail closed). Les erreurs de `appeler` remontent telles quelles.
 */
export async function genererSingulier({ appeler, context, notions, comptages, essaisMax = 2 }) {
  let interchangeables = []
  let raison = 'invalide'
  let retours = null
  const acceptees = new Map()
  // Relecture et vérification ne relancent que deux fois : ce qu'elles refusent encore est montré à l'enseignant
  // avec l'erreur signalée, plutôt que de faire échouer toute la génération.
  let toursRelecture = 0
  // Niveau exigé par l'objectif : lu dans le verbe de l'enseignant ; à défaut, fixé à la
  // première réponse lisible, pour que la cible ne bouge plus.
  let niveauVise = niveauDepuisObjectif(context.objectif)
  // Dernier lot relu en entier : il n'est pas perdu si les réparations suivantes échouent.
  let dernier = null
  for (let essai = 0; essai <= essaisMax; essai++) {
    const dernierEssai = essai === essaisMax
    interchangeables = []
    raison = 'invalide'
    const reprise = retours
    const ctx = reprise ? { ...context, precedent: reprise.lot, retours: reprise.liste } : context
    retours = null
    const texte = await appelerOuTroncature(appeler, 'cua_propositions', ctx)
    const brut = lotLisible(texte)
    let reel = null
    if (brut) {
      niveauVise ??= lireJson(texte)?.niveau_vise
      const propre = poserIds(nettoyerCua30(brut))
      const candidat = reprise ? fusionner(reprise.lot, propre, reprise.liste) : propre
      const refus = dedoublonner(defauts(candidat, notions, comptages, niveauVise))
      if (refus.length > 0) retours = { lot: candidat, liste: refus }
      else reel = candidat
    } else {
      // Réponse illisible : le lot précédent et ses retours restent valables pour la tentative suivante.
      retours = reprise
    }

    let avisDuLot = null
    if (reel) {
      // Deux questions distinctes, posées en parallèle : l'activité tient-elle (relecture), et chaque
      // fait est-il exact (vérification) ? Réunies, la seconde passe derrière le premier défaut venu.
      const [rel, ver] = await Promise.all([
        appelerOuTroncature(appeler, 'cua_relire', {
          lot: reel, notions, comptages, objectif: context.objectif, criteres: context.criteres, materiel: context.materiel,
        }),
        appelerOuTroncature(appeler, 'cua_verifier', { lot: reel, objectif: context.objectif }),
      ])
      const relecture = lireJson(rel)
      const verification = lireJson(ver)
      if (!Array.isArray(relecture?.verdicts) || !Array.isArray(verification?.erreurs)) {
        reel = null
      } else {
        const lus = new Map(relecture.verdicts.map((v) => [v?.id, v]))
        const ambigus = []
        avisDuLot = new Map()
        for (const p of Object.values(reel).flat()) {
          const contenu = JSON.stringify(p)
          // Une proposition déjà acceptée et inchangée n'est pas rejugée : sinon la boucle ne converge pas.
          let avis = acceptees.get(contenu)
          if (!avis) {
            const v = lus.get(p.id)
            const faits = verification.erreurs.filter((e) => e?.id === p.id)
            const dire = (e) => `« ${e.phrase} » : ${e.correction}`
            const graves = faits.filter((e) => e.gravite !== 'a_nuancer').map(dire)
            const notes = faits.filter((e) => e.gravite === 'a_nuancer').map(dire)
            if (v?.verdict === 'a_signaler') notes.unshift(v.motif)
            else if (v?.verdict !== 'clair') graves.unshift(v?.motif || 'ambigu à la relecture')
            avis = { a_relire: notes.join(' ; '), erreur_signalee: graves.join(' ; ') }
            if (graves.length > 0) ambigus.push({ id: p.id, motif: avis.erreur_signalee })
            else acceptees.set(contenu, avis)
          }
          avisDuLot.set(contenu, avis)
        }
        dernier = { reel, avis: avisDuLot }
        if (ambigus.length > 0 && toursRelecture < 2 && !dernierEssai) {
          toursRelecture++
          retours = { lot: reel, liste: ambigus }
          continue
        }
      }
    }
    if (!reel) {
      if (!dernierEssai || !dernier) continue
      reel = dernier.reel
      avisDuLot = dernier.avis
    }

    const miroir = lotLisible(
      await appelerOuTroncature(appeler, 'cua_propositions', { ...context, comptages: comptagesMiroir(notions, comptages) }),
    )
    if (!miroir) continue

    const jugement = lireJson(await appelerOuTroncature(appeler, 'cua_juger', { reel, miroir }))
    if (!jugement || !Array.isArray(jugement.verdicts)) continue

    const verdicts = new Map(jugement.verdicts.map((v) => [v?.id, v]))
    interchangeables = Object.values(reel).flat()
      .map((p) => p.id)
      .filter((id) => verdicts.get(id)?.verdict !== 'depend')
    if (interchangeables.length === 0) return { statut: 'ok', propositions: avecAvis(reel, avisDuLot), interchangeables: [] }
    raison = 'proximite'
    retours = {
      lot: reel,
      liste: interchangeables.map((id) => ({ id, motif: `conviendrait telle quelle à une autre classe : ${verdicts.get(id)?.justification || 'ancrer davantage sur les comptages'}` })),
    }
  }
  return { statut: 'echec', propositions: null, interchangeables, raison }
}
