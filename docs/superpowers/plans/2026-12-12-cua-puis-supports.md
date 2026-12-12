# DiffActif : la séquence CUA d'abord, les supports ensuite

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** à partir d'un chapitre, l'enseignant construit sa séquence CUA, puis obtient des supports accessibles qui la servent, avec une vérification des acquis par niveaux de Bloom et son corrigé.

**Architecture:** l'IA ne produit que du contenu structuré (JSON à schéma imposé). La mise en page est calculée par le code, comme le fait déjà `src/lib/auLayout.js`. L'enseignant relit et modifie avant tout export ou enregistrement.

**Tech Stack:** React 18, Vite, `docx`, Supabase, fonction Vercel `api/generate.js` (limite 120 s), Claude Sonnet 5.5.

**Spec:** ce document (section « Décisions ») et `docs/superpowers/specs/2026-12-11-cua-singuliere-design.md`.

## Décisions

### Constat (lu dans le code le 2026-12-12)

- L'app va de « Adapter » (aménagements universels) vers « Séquence CUA » : l'ordre est inversé.
- Le document transmis par « Adapter » (`activite_source`, `Module3_Sequence.jsx:54`) n'est envoyé à aucune action IA.
- Le texte du chapitre collé à la préamorce reste dans `PreamorceCours` : il n'est pas transmis à la page.
- Adaptation des supports : Haiku 5.5. Actions CUA : Sonnet 5.5, effort bas.
- Export « AU universel » : 12 pt, pied de page en italique. Il ne respecte pas les règles ci-dessous.
- La table `diff_sequences` ne garde ni le chapitre, ni les critères, ni les choix retenus.

### Approches

| Approche | Principe | Limite |
|---|---|---|
| A. Réutiliser le texte AU actuel | L'IA rend du texte balisé, l'export l'interprète | La mise en page dépend de ce que l'IA écrit |
| **B. Fiche structurée (retenue)** | L'IA remplit un schéma, le code met en page | Plus de code à écrire |
| C. Page HTML imprimée par le navigateur | Mise en page en CSS | Résultat différent selon le navigateur, pas de Word |

### Ce que « le même résultat » veut dire

Le texte généré varie d'un essai à l'autre. Le plan garantit la forme (code), la présence des parties attendues (contrôles) et la conservation de la version validée (enregistrement).

### Hors périmètre

- Nettoyage automatique d'un dessin scanné : l'enseignant ajoute une image déjà propre.
- Ajout automatique de traits de légende sur une image.
- Adaptations par profil : elles restent dans « Adapter », après la fiche universelle.

### Références

RISS injoignable le 2026-12-12. L'ordre « CUA puis supports » est un choix de conception. La taxonomie de Bloom révisée est une référence réelle, hors corpus RISS. Les identifiants cités par l'export actuel (W4414205903, W4402615917) sont à revérifier.

## Global Constraints

- A4 portrait, Arial 14 pt minimum dans tout le document élève, interligne 1,5, alignement à gauche.
- Ni italique ni police à empattement.
- Chaque consigne est une puce, verbe d'action en gras, une action par puce.
- Consigne, schéma éventuel et zone de travail sur la même page.
- Pagination « page x / y », matière et chapitre en titre.
- Modèle `claude-sonnet-5-5`, effort `medium`, réflexion `adaptive`, sous réserve de la tâche 1.
- Aucun aménagement raisonnable ni nom d'élève envoyé à l'IA.
- Rien n'est enregistré ni exporté sans relecture de l'enseignant.
- Le dépôt est public : aucun chapitre réel dans les fixtures.
- `npx vite build` passe avant tout push. Aucune fusion vers `main` sans accord.

## Review Focus

1. Chapitre très long : l'app annonce la coupure, elle ne tronque pas sans le dire.
2. Activité plus haute qu'une page : refus avec message, pas de coupure silencieuse.
3. Objectif « mémoriser » : aucune question de niveau supérieur.
4. Affirmation douteuse dans le chapitre : signalée à l'enseignant, jamais corrigée d'office.
5. Séquence enregistrée avant cette version (sans contexte) : elle s'ouvre, le bouton « Préparer les supports » explique ce qui manque.

---

### Task 1 : Sonnet 5.5 à effort moyen, mesuré

**Files:**
- Modify: `api/_cua.js` (`parametresCua`), `api/generate.js:69-73`
- Create: `scripts/mesure-effort.mjs` (local, non commité)
- Test: `scripts/test-cua.mjs`

**Interfaces:**
- Produces: `parametresCua(action)` renvoie `effort: 'medium'` ; `appliquer_au`, `adapter_activite`, `verifier_exercice` passent par `parametresCua` (ajouter leurs budgets à `MAX_TOKENS_CUA` avec au moins 8000 jetons, réflexion comprise, et leur message de coupure).

- [x] Commiter le contrôle de la séquence finale déjà écrit (durée, faits), après accord de l'enseignant.
- [x] Mesurer en local, sur la classe fictive, la durée de chaque action à effort `low` puis `medium`.
- [x] Règle de décision : `medium` si chaque appel reste sous 80 s et sans coupure `max_tokens`. Sinon garder `low` pour l'action fautive et l'écrire ici.
- [x] Ajouter au test : `parametresCua('creer_sequence').corps.output_config.effort === 'medium'` (ou la valeur décidée).
- [x] `node scripts/test-cua.mjs && npx vite build`, puis commit.

**Résultat du 2026-12-12** (un essai, classe fictive, appels en local) : `medium` retenu pour toutes les actions listées.

| Action | Effort bas, ou Haiku avant | Effort moyen |
|---|---|---|
| Un appel de propositions, le plus long | 54 s | 78,5 s |
| Génération complète des propositions (6 lots) | environ 5 min | environ 6 min 30 |
| Création de la séquence | 15 s | 27 s |
| `adapter_activite` | coupée à 2000 jetons (Haiku) | 13 s, complète |
| `verifier_exercice` | coupée à 800 jetons (Haiku) | 3 s, complète |

Marge étroite : 78,5 s pour un seuil de 80 s et une limite de 120 s. `proposer_pictos`, `suggerer_strategies` et `ameliorer_adaptation` restent sur Haiku.

### Task 2 : la fiche structurée et sa mise en page

**Files:**
- Create: `api/_supportSchema.js`, `src/lib/support.js`, `src/lib/exportSupport.js`, `scripts/test-support.mjs`
- Modify: `package.json` (script `test:support`)

**Interfaces:**
- Produces:
  - `SCHEMA_SUPPORT`, `SCHEMA_VERIFICATION` (JSON Schema, `additionalProperties: false`, tous les champs requis).
  - Fiche : `{ titre, matiere, activites: [{ titre, consignes: [{ verbe, texte }], blocs: [{ type, texte, items: [], colonnes: [], nombre }] }] }`, `type` parmi `paragraphe`, `puces`, `banque`, `lignes`, `cases`, `tableau`.
  - L'image n'est pas dans le schéma IA : `activite.image` est ajoutée par l'enseignant.
  - `validerSupport(fiche): string[]`, `estimerLignes(activite): number`, `LIGNES_PAR_PAGE = 30`.
  - `construireSupportDocx(fiche, { corrige }): Document` et `exportSupportDocx(fiche, options): Promise<void>`.

- [x] Écrire les tests sur une fiche fictive (la plante : racine, tige, feuille) :
  - `validerSupport` signale : consigne sans verbe, activité sans consigne, activité de plus de 30 lignes.
  - Dans le XML produit : aucune taille sous 28 demi-points, interligne `360` sur chaque paragraphe de texte, aucun `<w:i/>`, page 11906 × 16838.
  - Chaque activité : `keepNext` sur tous ses paragraphes sauf le dernier.
  - Deux constructions de la même fiche donnent le même `document.xml`.
- [x] `npm run test:support` échoue.
- [x] Écrire les trois modules.
- [x] Le test passe ; exporter la fiche fictive, l'ouvrir dans Word et vérifier qu'aucune activité n'est coupée.
- [x] Commit.

Limite à afficher à l'enseignant : Word fixe la pagination finale. L'estimation en lignes réduit le risque sans le supprimer.

**Résultat du 2026-12-12** : essais dans Word pour Mac avec des données fictives. Quatre activités remplies jusqu'à la limite (cases, lignes d'écriture, tableau, phrases longues) tiennent chacune sur une page après calibrage ; avant calibrage, 21 cases ou 25 lignes débordaient. Non vérifié : impression papier, autres traitements de texte. Les modules ne sont pas encore appelés par l'application (tâches 3 et 4).

### Task 3 : générer le support et la vérification des acquis

**Files:**
- Modify: `api/generate.js`, `api/_cua.js` (`SCHEMAS_CUA`, `MAX_TOKENS_CUA`), `api/_singularite.js` (liste des champs du vérificateur)
- Create: `src/lib/boucleSupport.js`, `scripts/test-boucle-support.mjs`

**Interfaces:**
- Consumes: `validerSupport`, `parametresCua`, `cua_verifier`.
- Produces:
  - Actions `support_eleve` et `verification_acquis`.
  - Contexte : `{ chapitre, objectif, criteres, bloom, choix, au, niveau, type_enseignement, matiere }`.
  - Vérification : `{ parties: [{ niveau, titre, consigne: { verbe, texte }, questions: [{ type, enonce, options: [], lignes: [], colonnes: [] }], reponses: [], remediation }] }`.
  - `niveauxAttendus(bloom): string[]` : de `memoriser` jusqu'au niveau visé, sans dépasser `evaluer`.
  - `genererSupports({ appeler, context }): Promise<{ fiche, verification, alertes: string[], faitsVerifies: boolean }>`.

Règles du prompt : n'ajouter aucun fait absent du chapitre ; phrases courtes ; mots-clés en gras ; reprendre les choix d'expression retenus dans la séquence sous forme de cases « je choisis » ; les critères de réussite figurent sur la fiche.

- [x] Tests avec `appeler` simulé :
  - `niveauxAttendus('comprendre')` vaut `['memoriser', 'comprendre']`.
  - Une partie au-dessus du niveau visé, ou un niveau manquant, déclenche une seule régénération.
  - Une erreur de fait signalée apparaît dans `alertes` et le texte n'est pas modifié.
  - Vérificateur en échec : `faitsVerifies === false`, la fiche est rendue avec un avertissement.
  - Chapitre de plus de 30 000 caractères : refus avec un message qui demande de le découper, aucun appel.
- [x] Le test échoue, écrire le code, le test passe.
- [x] Un essai réel en local avec la clé, sur le chapitre fictif ; noter la durée.
- [x] Commit.

**Résultat du 2026-12-12** : deux essais réels sur un cours fictif, environ 20 s chacun (fiche, vérification, contrôle des faits), sans reprise ni coupure ; chaque activité sur une page dans Word.

Premier essai : réponses écrites dans les intitulés de tableau, note pour l'enseignant sur la fiche, énigmes annoncées mais absentes. Consignes à l'IA renforcées (fiche autonome, adressée à l'élève, sans réponse dans les intitulés) ; ces trois défauts ne sont plus là au second essai.

Restent à la relecture de l'enseignant, non contrôlables par le code : consigne mal accordée à son tableau (« avec les mots de la banque » alors que ces mots sont les intitulés de lignes), indice dans un intitulé (« E. coli (bactérie) »). La tâche 4 doit donc rendre la fiche modifiable avant export.

### Task 4 : enchaîner séquence puis supports

**Files:**
- Modify: `src/components/PreamorceCours.jsx` (`onPret` transmet `cours`), `src/pages/Module3_Sequence.jsx`, `src/pages/Module2_Adapter.jsx:1057`, `src/App.jsx`, `src/pages/Dashboard.jsx`, `src/lib/exportDocx.js`
- Create: `src/pages/Supports.jsx` (route `/supports`), `supabase/migration-supports.sql`

**Interfaces:**
- Consumes: `genererSupports`, `exportSupportDocx`.
- Produces: `diff_sequences.contexte jsonb` (`chapitre, criteres, choix, bloom`) et `diff_sequences.supports jsonb` (version validée).

- [x] Avant la migration : `grep -rIn "create table\|add column" --include=*.sql --exclude-dir=node_modules .` ; aucune colonne `contexte` ou `supports` existante sur `diff_sequences`.
- [x] Migration : `alter table public.diff_sequences add column if not exists contexte jsonb, add column if not exists supports jsonb;`. Vérifier que la politique RLS de la table couvre toujours `auth.uid() = user_id`. L'appliquer dans Supabase est un geste de l'enseignant ou demande son accord.
- [x] Après enregistrement d'une séquence : bouton principal « Préparer les supports de cette séquence ».
- [x] Retirer le bouton « Adapter » vers « Séquence ». Le menu présente : 1. Séquence CUA, 2. Supports, 3. Adapter par profil.
- [x] Écran Supports, dans l'ordre : chapitre (prérempli, modifiable), proposition éditable par activité avec alertes au-dessus, image facultative, case « J'ai relu », export élève et export enseignant, enregistrement. Chaque champ a un libellé, un exemple et un texte d'aide.
- [x] « Rouvrir » une séquence enregistrée redonne la même fiche sans appel IA.
- [x] Une séquence sans `contexte` (enregistrée avant) affiche ce qui manque (chapitre, critères, niveau visé) et le fait saisir ; aucun appel avant.
- [x] Export AU existant : 14 pt, pied de page sans italique, références retirées tant qu'elles ne sont pas revérifiées.
- [x] Tests, `npx vite build`, vérification à l'écran avec `vercel dev`, commit.

Résultat (12/12/2026) : tests et `vite build` passent. `vercel dev` non disponible : parcours vérifié sur un banc local (connexion et base simulées en mémoire, IA réelle, `api/generate.js` réel). Restent à vérifier sur la préversion : Supabase et RLS réels, l'export Word ouvert depuis le navigateur. Migration `supabase/migration-supports.sql` écrite, **non appliquée**.

### Task 5 : le chapitre témoin

**Files:**
- Aucun fichier commité ; travail local avec le chapitre UQ18.

- [ ] Sur la préversion : préamorce, séquence CUA, supports, pour le chapitre UQ18 (classe fictive).
- [ ] Comparer avec la fiche faite à la main (`supports/UQ18-accessible/`) : règles de mise en page, parties de la vérification, faits signalés (chromosomes, vacuoles).
- [ ] Refaire un second essai et noter ce qui change d'un essai à l'autre.
- [ ] Contrôler la pagination dans Word et en PDF.
- [ ] Relecture par l'enseignant. Fusion vers `main` seulement sur sa demande.
