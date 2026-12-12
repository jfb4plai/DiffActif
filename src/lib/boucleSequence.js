/**
 * Contrôle de la séquence finale : la durée est calculée par l'app, les faits sont vérifiés par l'IA.
 * Une séquence trop longue ou fausse est régénérée une fois ; ce qui reste est montré à l'enseignant.
 */

function lireJson(texte) {
  try {
    return JSON.parse(String(texte).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
  } catch {
    return null
  }
}

/** Étapes et points de vigilance d'une réponse, ou null si elle est inexploitable. */
function lireSequence(texte, nbSeances) {
  const j = lireJson(texte)
  const etapes = j?.etapes
  if (!Array.isArray(etapes) || !etapes.length) return null
  const valide = (e) => Number.isInteger(e?.seance) && e.seance >= 1 && e.seance <= Number(nbSeances)
    && Number.isInteger(e.minutes) && e.minutes > 0 && e.titre && e.contenu
  if (!etapes.every(valide)) return null
  return { etapes: [...etapes].sort((a, b) => a.seance - b.seance), vigilance: Array.isArray(j.vigilance) ? j.vigilance : [] }
}

export function depassements(etapes, nbSeances, dureeSeance) {
  const motifs = []
  for (let s = 1; s <= Number(nbSeances); s++) {
    const total = etapes.filter((e) => e.seance === s).reduce((t, e) => t + e.minutes, 0)
    if (total > Number(dureeSeance)) motifs.push(`Séance ${s} : ${total} minutes prévues pour ${dureeSeance} disponibles.`)
  }
  return motifs
}

export function composerSequence(etapes, vigilance = []) {
  const blocs = []
  let seance = 0
  etapes.forEach((e, i) => {
    if (e.seance !== seance) {
      seance = e.seance
      blocs.push(`Séance ${seance}`)
    }
    blocs.push(`Étape ${i + 1} : ${e.titre} (${e.minutes} min)\n${e.contenu.trim()}`)
  })
  if (vigilance.length) blocs.push(`Points de vigilance\n${vigilance.map((v) => `- ${v}`).join('\n')}`)
  return blocs.join('\n\n')
}

const tronquee = async (appeler, action, context) => {
  try {
    return await appeler(action, context)
  } catch (e) {
    if (e?.code === 'troncature') return null
    throw e
  }
}

/** Erreurs de fait d'une séquence, ou null si la vérification n'a pas abouti. */
async function verifier(appeler, etapes, objectif) {
  const sequence = etapes.map((e, i) => ({ id: `etape-${i + 1}`, titre: e.titre, contenu: e.contenu }))
  const erreurs = lireJson(await tronquee(appeler, 'cua_verifier', { lot: { sequence }, objectif }))?.erreurs
  if (!Array.isArray(erreurs)) return null
  return erreurs.map((e) => {
    const n = /^etape-(\d+)$/.exec(e?.id)?.[1]
    const grave = e?.gravite !== 'a_nuancer'
    return { grave, texte: `${grave ? 'Erreur signalée' : 'À vérifier'}${n ? `, Étape ${n}` : ''} : « ${e?.phrase} » : ${e?.correction}` }
  })
}

export async function genererSequence({ appeler, context }) {
  const examiner = async (seq) => {
    const duree = depassements(seq.etapes, context.nb_seances, context.duree_seance)
    const faits = await verifier(appeler, seq.etapes, context.objectif)
    const graves = (faits ?? []).filter((f) => f.grave)
    return { ...seq, duree, faits, motifs: [...duree, ...graves.map((f) => f.texte)] }
  }

  // Première génération : une coupure remonte avec le message de l'API.
  let seq = lireSequence(await appeler('creer_sequence', context), context.nb_seances)
  let retenue = seq ? await examiner(seq) : null

  if (!retenue || retenue.motifs.length) {
    const reprise = retenue ? { ...context, retour_sequence: { etapes: retenue.etapes, motifs: retenue.motifs } } : context
    const texte = retenue ? await tronquee(appeler, 'creer_sequence', reprise) : await appeler('creer_sequence', reprise)
    seq = lireSequence(texte, context.nb_seances)
    if (seq) {
      const autre = await examiner(seq)
      // La reprise ne remplace la première version que si elle n'est pas plus mauvaise.
      const pire = retenue && (autre.duree.length > retenue.duree.length
        || (autre.duree.length === retenue.duree.length && autre.motifs.length > retenue.motifs.length))
      if (!pire) retenue = autre
    }
  }
  if (!retenue) throw new Error("La réponse de l'IA est illisible. Réessayez.")

  return {
    texte: composerSequence(retenue.etapes, retenue.vigilance),
    alertes: [...retenue.duree, ...(retenue.faits ?? []).map((f) => f.texte)],
    faitsVerifies: retenue.faits !== null,
  }
}
