# Séquence CUA singulière — plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aucune séquence CUA n'est proposée sans retour d'une préamorce faite avec la classe ; chaque proposition est ancrée dans ce retour et passe une contre-épreuve de singularité.

**Architecture:** Logique pure testable dans `src/lib/` (verrou, comptages miroir, validation d'ancrage, boucle de régénération avec `appeler` injecté). Prompts et schémas serveur dans `api/_singularite.js`, branchés sur `api/generate.js` par trois nouvelles actions (`cua_extraire`, `cua_preamorce`, `cua_juger`) et un champ `ancrage` ajouté à `cua_propositions`. Un composant `PreamorceCours.jsx` porte les étapes 1 à 6 du parcours ; `Module3_Sequence.jsx` l'intègre et pilote la boucle.

**Tech Stack:** React 18/Vite, Vercel Functions (`api/*.js`), scripts de test Node `assert` (`scripts/test-*.mjs`), Claude via `/api/generate`.

**Spec:** `docs/superpowers/specs/2026-12-11-cua-singuliere-design.md`

## Global Constraints

- Modèle : `claude-haiku-5-5` (Haiku 5.5, décision de Jean-François du 2026-12-11) à la place de `claude-haiku-4-5-20251001` codé dans `api/generate.js`. L'identifiant n'a jamais été testé par appel API : le vérifier à la Tâche 0 avant tout le reste. Le commit `ceb6338` montre que Sonnet 5.5 refuse `temperature` : si Haiku 5.5 la refuse aussi, la retirer de `api/generate.js` (comme dans `api/extract.js`), consigner la décision ; la contre-épreuve reste valable, le jugement porte alors sur des sorties non déterministes.
- IA déclaudisée : jamais « Voici », « Bien sûr », préambules (réutiliser `antiClaudisation` de `api/generate.js`).
- Split 80/20 : tout résultat IA s'affiche dans une zone éditable avant enregistrement ; aucune décision automatique sur les élèves.
- Aucun nom ni code d'élève dans ce flux ; retour de préamorce au niveau de la classe uniquement.
- AR hors IA : aucun AR dans aucun message envoyé à l'IA (test existant dans `scripts/test-cua.mjs` à conserver vert).
- Le cours téléversé ne part à l'IA qu'une fois (action `cua_extraire`) ; rien conservé au-delà de la séance ; aucune table Supabase créée.
- Guidage contextuel sur chaque champ saisi : label précis, placeholder concret avec exemple, texte d'aide sur l'impact. Police minimum 16 px, pas de mur de texte.
- Aucune affirmation scientifique inscrite dans l'interface sans vérification RISS (serveur RISS injoignable le 2026-12-11) ; sinon omise ou marquée « hors corpus RISS ».
- Verrou : limité aux notions marquées « clés ». Régénération : 2 maximum par lot. En cas d'échec persistant, ne jamais livrer le lot en silence.
- Pas de `git push` dans ce plan ; `npx vite build` doit passer avant tout push ultérieur. Tester les appels IA avec `vercel dev`, pas `vite dev`.

## Review Focus

- Comptages tous à zéro, ou dont le total dépasse le nombre d'élèves présents saisi : le verrou refuse et dit quelle notion.
- Cours vide ou illisible (OCR douteux, aucune notion extraite) : message clair, aucune préamorce générée.
- Nom d'élève tapé dans la note libre ou dans les freins d'accrochage : le contrôle existant `nomsDans` bloque aussi ces champs.
- L'IA cite une catégorie qui compte zéro élève pour la notion (ancrage cosmétique) : proposition rejetée.
- Erreur réseau ou API surchargée au milieu de la boucle : aucun lot partiel affiché, message d'erreur, état précédent conservé.
- Classe où tous savent, ou classe où personne ne sait : le comptage miroir diffère quand même de l'original.
- Modification du cours, des notions ou des comptages après génération : propositions et séquence caduques (`reinitialiser`).

---

### Task 0: Préparer la branche (faite par le contrôleur : worktree `projets/diffactif-singuliere`, branche `feat/cua-singuliere` ; les 20 « modifications » de `projets/diffactif` étaient des fins de ligne CRLF seules, aucune modification de contenu ; seuls Step 3 de cette tâche et la ligne `node scripts/test-cua.mjs` restent à exécuter)

**Files:** aucun.

- [ ] **Step 1:** Lancer `git status --short` dans `projets/diffactif`. L'arbre contient déjà des modifications non commitées (`api/_cua.js`, `api/generate.js`, `scripts/test-cua.mjs`, `src/components/FicheClasse.jsx`, etc.). Demander à Jean-François de les commiter ou de les mettre de côté ; ne rien commiter à sa place.
- [ ] **Step 2:** Une fois l'arbre propre : `git switch -c feat/cua-singuliere`. Lancer `node scripts/test-cua.mjs` ; attendu : `test-cua : OK`.
- [ ] **Step 3:** Dans `api/generate.js`, remplacer `model: 'claude-haiku-4-5-20251001'` par `model: 'claude-haiku-5-5'`. Vérifier par un appel réel (script jetable lisant `ANTHROPIC_API_KEY` dans `.env`, requête minimale avec `temperature: 0` et `output_config` JSON schema) que l'API accepte l'identifiant, la température et le format structuré ; sinon s'arrêter et rendre compte à Jean-François. Commit : `git add api/generate.js && git commit -m "chore: Haiku 5.5 pour la génération"`.

### Task 1: Logique pure de singularité

**Files:**
- Create: `src/lib/singularite.js`
- Create: `scripts/test-singularite.mjs`
- Modify: `package.json` (script `"test:singularite": "node scripts/test-singularite.mjs"`)

**Interfaces:**
- Produces:
  - `CATEGORIES = ['sait', 'hesite', 'confond', 'ne_sait_pas']`
  - Notion : `{ id: string, libelle: string, cle: boolean }` ; comptages : `{ [notionId]: { sait, hesite, confond, ne_sait_pas } }` (entiers ≥ 0).
  - `verrouPreamorce(notions, comptages, presents) -> { ok: boolean, manquantes: string[], erreurs: string[] }` (`manquantes` = libellés des notions clés sans comptage ; `erreurs` = phrases en français, une par problème).
  - `comptagesMiroir(notions, comptages) -> comptages` : par notion, total conservé ; si `(sait + hesite) * 2 >= total` tout passe en `ne_sait_pas`, sinon tout passe en `sait`.
  - `lotBienForme(propositions) -> boolean` : exactement 3 propositions par pilier de `PILIERS_CUA`.
  - `validerAncrage(propositions, notions, comptages) -> string[]` : ids invalides. Proposition `{ id, titre, description, materiel, ancrage: { notion_id, categorie, effet } }` ; invalide si la notion n'existe pas, si la catégorie n'est pas dans `CATEGORIES`, si `comptages[notion_id][categorie]` vaut 0, ou si `effet` est vide.

- [ ] **Step 1: Écrire `scripts/test-singularite.mjs`** (échec attendu : module absent). Assertions :
  - `verrouPreamorce` : notion clé sans comptage → `ok === false` et `manquantes` contient son libellé ; comptage `{0,0,0,0}` sur notion clé → refusé ; total 25 avec `presents = 20` → `erreurs.length === 1` ; notion non clé sans comptage → `ok === true` ; comptages complets → `ok === true`.
  - `comptagesMiroir` : `{sait:6,hesite:3,confond:9,ne_sait_pas:2}` → `{sait:20,hesite:0,confond:0,ne_sait_pas:0}` ; `{sait:20,…0}` → `{ne_sait_pas:20,…0}` ; le total est conservé dans les deux cas ; l'objet d'entrée n'est pas modifié.
  - `lotBienForme` : vrai avec 3×3, faux avec 2 dans un pilier, faux si un pilier manque.
  - `validerAncrage` : une proposition citant `confond` avec 0 élève est dans la liste ; une `notion_id` inconnue aussi ; un `effet` de blancs aussi ; une proposition valide n'y est pas.
- [ ] **Step 2:** `node scripts/test-singularite.mjs` → échec (module introuvable).
- [ ] **Step 3:** Implémenter les quatre fonctions dans `src/lib/singularite.js` (importer `PILIERS_CUA` depuis `./cua.js`).
- [ ] **Step 4:** `npm run test:singularite` → `test-singularite : OK`.
- [ ] **Step 5:** `git add src/lib/singularite.js scripts/test-singularite.mjs package.json && git commit -m "feat: verrou, comptages miroir et validation d'ancrage"`

### Task 2: Prompts et schémas serveur

**Files:**
- Create: `api/_singularite.js`
- Modify: `api/_cua.js` (schéma `cua_propositions` : champ `ancrage` obligatoire ; `messageCua` ; `systemCua` délègue les nouvelles actions ; `MAX_TOKENS_CUA`)
- Modify: `api/generate.js` (lecture de `SCHEMAS_CUA` déjà générique ; ajouter les trois actions dans `buildUserMessage`)
- Modify: `scripts/test-cua.mjs`

**Interfaces:**
- Consumes: `CATEGORIES` de `src/lib/singularite.js` (importé tel quel dans `api/_singularite.js` ; chemin relatif `../src/lib/singularite.js`).
- Produces (dans `SCHEMAS_CUA`, clés d'action) :
  - `cua_extraire` → `{ notions: [{ id, libelle, cle: boolean, prerequis_implicite: string }], mots_obstacles: string[], ecart_niveau: { signale: boolean, detail: string } }`. Contexte reçu : `{ cours, niveau, type_enseignement, matiere }`.
  - `cua_preamorce` → `{ items: [{ notion_id, consigne_orale, mode_reponse: 'oral'|'ardoise'|'dessin'|'designation', attendu, erreurs_typiques: string[], version_visuelle: string }], item_lien_metier: string }`. Contexte reçu : `{ notions, mots_obstacles, profils, freins, description }`. `item_lien_metier` est une chaîne vide quand `freins` est vide.
  - `cua_juger` → `{ verdicts: [{ id, verdict: 'depend'|'interchangeable', justification }] }`. Contexte reçu : `{ reel, miroir }`, deux objets `{ pilier: [proposition] }`.
  - `cua_propositions` : chaque proposition gagne `ancrage: { notion_id, categorie (enum CATEGORIES), effet }`.
  - `messageCua(c)` ajoute, quand `c.notions` existe, un bloc « Préamorce de la classe » listant par notion : libellé, clé oui/non, les quatre comptages, note libre éventuelle ; puis `Mots-obstacles`, puis `Freins d'accrochage signalés`.

- [ ] **Step 1: Étendre `scripts/test-cua.mjs`** (échec attendu) avec :
  - `SCHEMAS_CUA.cua_propositions.properties.engagement.items.required` contient `'ancrage'` ; l'enum de `ancrage.properties.categorie` vaut `['sait','hesite','confond','ne_sait_pas']`.
  - `SCHEMAS_CUA` contient `cua_extraire`, `cua_preamorce`, `cua_juger` ; `MAX_TOKENS_CUA` les nomme tous.
  - `messageCua({ …, notions: [{id:'n1',libelle:'Noyau',cle:true}], comptages: {n1:{sait:2,hesite:3,confond:9,ne_sait_pas:6}}, freins:'Peu de lien avec le métier' })` contient `Noyau`, `confond : 9` et `Peu de lien avec le métier`.
  - `systemCua('cua_propositions','')` contient « ancrage » et ne contient toujours pas « raisonnables ».
  - `systemCua('cua_juger','')` non nul, demande de juger si une proposition « conviendrait à une autre classe ».
  - Garder les assertions existantes (AR absent du message et du schéma).
- [ ] **Step 2:** `node scripts/test-cua.mjs` → échec.
- [ ] **Step 3:** Implémenter dans `api/_singularite.js` les trois schémas et trois fonctions système `systemExtraire`, `systemPreamorce`, `systemJuger` (chacune `(base) => string`) ; règles de contenu :
  - Extraction : 4 à 8 notions, `cle` vrai pour celles sans lesquelles l'objectif ne peut être atteint ; `ecart_niveau.signale` vrai si le vocabulaire du cours dépasse nettement le niveau déclaré ; n'inventer aucune notion absente du cours.
  - Préamorce : 5 minutes au total, un item par notion clé et au plus un par autre notion ; chaque item répond à l'oral, sur ardoise, par dessin ou par désignation, jamais par lecture ou écriture d'un texte ; `version_visuelle` décrit un support sans texte (dessin, objet, geste) pour allophones ; ne demande ni nom d'élève ni information médicale.
  - Juge : par proposition du lot réel, dire si elle dépend des comptages de la classe ou si elle conviendrait telle quelle au lot miroir ; une phrase de justification.
- [ ] **Step 4:** Dans `api/_cua.js` : brancher `systemCua` pour les nouvelles actions, ajouter `ancrage` à `PROPOSITION`, ajouter à `systemCua('cua_propositions', …)` la règle « chaque proposition cite une notion, une catégorie dont le comptage est supérieur à zéro, et dit ce que ce comptage change dans la proposition » ; étendre `messageCua` et `MAX_TOKENS_CUA` (`cua_extraire: 1500`, `cua_preamorce: 2000`, `cua_juger: 1500`, `cua_propositions: 5000`).
- [ ] **Step 5:** Dans `api/generate.js`, ajouter les trois branches de `buildUserMessage` (même style que `cua_propositions` : `messageCua` ou le cours, puis une phrase d'instruction). Pour `cua_extraire`, le message contient le cours entre `"""`.
- [ ] **Step 6:** `node scripts/test-cua.mjs` → `test-cua : OK`.
- [ ] **Step 7:** `git add api/_singularite.js api/_cua.js api/generate.js scripts/test-cua.mjs && git commit -m "feat: actions cua_extraire, cua_preamorce, cua_juger et ancrage des propositions"`

### Task 3: Boucle de génération singulière

**Files:**
- Create: `src/lib/boucleSingularite.js`
- Modify: `scripts/test-singularite.mjs`

**Interfaces:**
- Consumes: `comptagesMiroir`, `lotBienForme`, `validerAncrage` (Task 1) ; actions `cua_propositions` et `cua_juger` (Task 2).
- Produces: `genererSingulier({ appeler, context, notions, comptages, essaisMax = 2 }) -> Promise<{ statut: 'ok'|'echec', propositions: object|null, interchangeables: string[] }>`
  - `appeler(action, context) -> Promise<string>` renvoie le texte JSON (même contrat que `appeler` de `Module3_Sequence.jsx`).
  - À chaque tentative : `cua_propositions` avec `context` ; si le lot est mal formé ou si `validerAncrage` renvoie des ids, tentative suivante sans appeler le juge ; sinon `cua_propositions` avec `{ ...context, comptages: comptagesMiroir(notions, comptages) }`, puis `cua_juger({ reel, miroir })`. Aucune « interchangeable » → `ok`.
  - Les ids `${pilier}-${index}` et `pilier` sont posés par la boucle sur chaque proposition. Maximum `1 + essaisMax` tentatives. En échec : `propositions: null`.
  - Une erreur de `appeler` remonte telle quelle (pas de lot partiel).

- [ ] **Step 1: Ajouter à `scripts/test-singularite.mjs`** (échec attendu), avec un `appeler` factice qui compte ses appels par action :
  - Lot valide et juge « depend » partout → `statut === 'ok'`, 3 appels (`cua_propositions` ×2, `cua_juger` ×1), ids `representation-0` présents.
  - Juge qui répond « interchangeable » pour un id à la 1re tentative puis « depend » → `ok`, 6 appels.
  - Juge « interchangeable » à chaque fois → `statut === 'echec'`, `propositions === null`, `interchangeables.length > 0`, exactement 9 appels (3 tentatives).
  - Lot dont l'ancrage cite une catégorie à zéro à la 1re tentative → pas d'appel au juge à cette tentative ; 2e tentative valide → `ok`.
  - `appeler` qui lève `Error('API surchargée')` → la promesse rejette avec ce message.
  - Classe « tous savent » : l'appel miroir reçoit des comptages où `ne_sait_pas` vaut le total.
- [ ] **Step 2:** `npm run test:singularite` → échec.
- [ ] **Step 3:** Implémenter `genererSingulier` dans `src/lib/boucleSingularite.js`.
- [ ] **Step 4:** `npm run test:singularite` → `test-singularite : OK`.
- [ ] **Step 5:** `git add src/lib/boucleSingularite.js scripts/test-singularite.mjs && git commit -m "feat: boucle d'ancrage et de contre-épreuve"`

### Task 4: Composant PreamorceCours

**Files:**
- Create: `src/components/PreamorceCours.jsx`

**Interfaces:**
- Consumes: `extractFile(file)` de `src/lib/extractFile.js` (renvoie `{ text, hasDoutes, nbDoutes, … }`) ; `apiFetch` ; `verrouPreamorce`, `CATEGORIES` (Task 1) ; actions `cua_extraire`, `cua_preamorce` (Task 2).
- Produces: `<PreamorceCours contexte={ { matiere, niveau, type_enseignement, profils, description } } freins={string} onPret={(p) => void} onModifie={() => void} />` où `p = { notions, motsObstacles, comptages, presents, notes }` (`notes: { [notionId]: string }`, notes libres facultatives) ; `onPret(null)` quand le verrou n'est plus satisfait ; `onModifie()` à toute modification (pour déclencher `reinitialiser` côté page).

Comportement, étape par étape dans le composant :
1. Entrée du cours : fichier (PDF, Word, image) via `extractFile`, ou texte collé. Si `hasDoutes`, afficher le nombre de passages douteux et demander relecture du texte dans une zone éditable. Texte vide → message, rien ne part à l'IA.
2. Bouton « Extraire les notions » → `cua_extraire`. Affichage éditable : libellé de chaque notion, case « clé », mots-obstacles ; si `ecart_niveau.signale`, bandeau avec le détail. Zéro notion → message « Aucune notion n'a pu être extraite », blocage de la suite.
3. Bouton « Générer la préamorce » → `cua_preamorce`. Chaque item (consigne, mode, attendu, erreurs typiques, version visuelle) dans une zone éditable ; `item_lien_metier` affiché seulement s'il n'est pas vide.
4. Saisie du retour : champ « Élèves présents » (entier), puis pour chaque notion quatre boutons +/− (une catégorie de `CATEGORIES` chacun) et une note libre facultative. Libellés des catégories en français : « Sait », « Hésite », « Confond », « Ne sait pas ».
5. À chaque changement, recalculer `verrouPreamorce` ; afficher `erreurs` et `manquantes` en clair ; appeler `onPret(p)` si `ok`, sinon `onPret(null)`.
Chaque champ a label, placeholder concret et aide (ex. aide « Comptez à main levée ou sur ardoise ; aucun nom. Ces chiffres orientent chaque proposition de la séquence. »).

- [ ] **Step 1:** Écrire le composant selon le comportement ci-dessus, en réutilisant les classes `card`, `plai-*` et les tailles de texte déjà utilisées dans `src/pages/Module3_Sequence.jsx` (≥ 16 px).
- [ ] **Step 2:** `npx vite build` → build sans erreur.
- [ ] **Step 3:** `git add src/components/PreamorceCours.jsx && git commit -m "feat: composant PreamorceCours"`

### Task 5: Intégration dans Module3_Sequence

**Files:**
- Modify: `src/pages/Module3_Sequence.jsx`

**Interfaces:**
- Consumes: `PreamorceCours` (Task 4), `genererSingulier` (Task 3), `verrouPreamorce` (Task 1).

- [ ] **Step 1:** Ajouter au champ `CHAMPS_CONTEXTE` un champ `freins` : label « Freins d'accrochage observés », placeholder « Ex : peu de lien visible avec les cours d'atelier ; deux élèves allophones débutants en français », aide « Orientent la préamorce (un item sur le lien avec le métier) et les propositions d'engagement. Pas de nom ni d'information médicale. » ; état `form.freins` initialisé à `''`. Ne pas le rendre obligatoire.
- [ ] **Step 2:** Ajouter l'état `preamorce` (`null` ou `p` de `onPret`), le remettre à `null` dans `reinitialiser`. Monter `<PreamorceCours …>` dans le parcours IA, avant le bouton de lancement ; `onModifie` appelle `reinitialiser` sans effacer ce que le composant garde en interne.
- [ ] **Step 3:** Étendre `contexteIA` : `notions`, `mots_obstacles`, `comptages`, `notes`, `freins` issus de `preamorce`.
- [ ] **Step 4:** Ajouter à `manques` (mode IA seulement) « la préamorce faite avec la classe (retour de comptage sur les notions clés) » tant que `preamorce` est `null`. Le mode sans IA reste inchangé.
- [ ] **Step 5:** Remplacer `chargerPropositions` : appeler `genererSingulier({ appeler, context, notions: preamorce.notions, comptages: preamorce.comptages })` ; sur `ok`, `setPropositions` à partir de `propositions` (ids déjà posés) ; sur `echec`, `setError` avec un message qui dit que les propositions restent trop proches d'une autre classe et demande une précision dans la description ou les notes de comptage ; ne jamais appeler `setPropositions` en échec. Supprimer le contrôle « 3 propositions par principe » devenu redondant avec `lotBienForme`.
- [ ] **Step 6:** Afficher dans chaque carte de proposition la ligne d'ancrage : notion, catégorie, effet. Inclure `form.freins` et les `notes` dans `nomsSaisis`.
- [ ] **Step 7:** Test manuel avec `vercel dev` (pas `vite dev`), cours UQ18 (`~/Downloads/1791530450310_UAA18 activité 2.pdf`) et classe de référence 4P : le bouton de lancement reste bloqué tant que la préamorce n'est pas comptée ; comptages à 0 refusés avec message ; total supérieur aux présents refusé ; après comptage, 9 propositions affichées chacune avec son ancrage ; changer un comptage vide les propositions ; couper le réseau pendant la génération n'affiche aucun lot et un message d'erreur.
- [ ] **Step 8:** `npx vite build` → sans erreur ; `node scripts/test-cua.mjs && npm run test:singularite` → OK.
- [ ] **Step 9:** `git add src/pages/Module3_Sequence.jsx && git commit -m "feat: préamorce obligatoire et propositions ancrées dans Module3"`

### Task 6: Test réel de divergence entre deux classes

**Files:**
- Create: `scripts/fixtures/classes-fictives.mjs`
- Create: `scripts/test-singularite-reel.mjs`
- Modify: `package.json` (script `"test:singularite-reel": "node scripts/test-singularite-reel.mjs"`)

**Interfaces:**
- Consumes: `SCHEMAS_CUA`, `systemCua`, `messageCua` (`api/_cua.js`), `comptagesMiroir`.

- [ ] **Step 1:** Fixture : notions du cours UQ18 (cellule, noyau délimité par une membrane, ADN, cytoplasme et organites, paroi, être unicellulaire ou pluricellulaire ; une notion non clé), et deux classes **fictives** (marquées comme telles) : « 4P mécanique et électricité » (cours commun de sciences ; freins : peu de lien avec les cours professionnels ; allophones et élèves à besoins spécifiques ; peu de notions du fondamental ; 18 présents ; comptages majoritairement « ne sait pas » / « confond ») et « 5G sciences » (acquis solides, comptages majoritairement « sait » ; 22 présents).
- [ ] **Step 2:** Script, modèle de `scripts/test-extraction-reelle.mjs` (clé lue dans `.env`, appel direct à l'API Anthropic, même modèle (`claude-haiku-5-5`) et `temperature: 0` que `api/generate.js`, mêmes schémas). Pour chaque classe : un lot **avec** préamorce (messageCua avec notions et comptages) et un lot **sans** (messageCua sans ces champs, même description). Mesure : `divergence(a, b) = 1 - jaccard` sur les mots de plus de 3 lettres des titres et descriptions des 9 propositions. Assertions : tous les lots ont 3 propositions par pilier ; chaque proposition du lot avec préamorce passe `validerAncrage` ; `divergenceAvec > divergenceSans`. Afficher les deux scores et les 9 titres de chaque classe pour relecture humaine.
- [ ] **Step 3:** Lancer `npm run test:singularite-reel` (consomme des tokens). Si `divergenceAvec <= divergenceSans`, ne pas modifier l'assertion : renforcer le prompt dans `api/_cua.js` (Task 2) et relancer. Joindre les scores et les titres au compte rendu pour Jean-François.
- [ ] **Step 4:** `git add scripts/fixtures/classes-fictives.mjs scripts/test-singularite-reel.mjs package.json && git commit -m "test: divergence réelle entre deux classes fictives"`

### Task 7: Note de session et clôture

**Files:**
- Modify: `memory/diffactif-session-prompt.md` (à la racine du workspace, `claude-workspace/memory/`)

- [ ] **Step 1:** Ajouter une section datée avec : décisions du 2026-12-11 (préamorce obligatoire, approche B, comptage en 4 catégories, 2 régénérations), fichiers créés, résultats de `test:singularite-reel`, et ce qui reste non vérifié (références RISS, ergonomie de saisie sur tablette, chantier 2 mise en forme des ressources).
- [ ] **Step 2:** `npx vite build` → sans erreur. Ne pas pousser ; demander à Jean-François avant tout `git push` sur `main`.
