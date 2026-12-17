# Écrans web : bloc « Parents » de la fiche élève et page « Familles à vérifier »

Date : 2026-11-25 · Statut : en attente de validation (questions du contrôle constructeur intégrées)
Backend : PR #116 (corrections parent, fusionnée) et PR #117 (Familles à vérifier, ouverte).
Contrats API : fin des specs backend `2026-11-25-parents-fiche-eleve-design.md` et
`2026-11-25-familles-a-verifier-design.md` (dépôt backend, `docs/superpowers/specs/`).

## Pourquoi

Le backend sait désormais retirer un parent, changer de numéro pour un seul élève, relier à un frère / une
sœur, refuser le renommage silencieux (409 de conflit) et lister les familles incohérentes. Sans écran, le
secrétariat ne peut rien en faire : il faut ces deux écrans, au rendu professionnel, aux couleurs de l'école.

## Objectifs

1. **Bloc « Parents »** de la fiche élève (évolution de `StudentGuardiansPanel`) avec les actions de la PR #116.
2. **Page `/admin/familles`** « Familles à vérifier » (PR #117).
3. Rendu soigné, **couleurs de l'école** (accent choisi par l'école, mode sombre), maquettes validées (option A pour les deux).

## Non-objectifs

- Refonte visuelle du reste de l'application ou de `profile-ui.tsx` (domaine du collaborateur).
- Corriger des données depuis la page Familles (on corrige sur la fiche élève).
- Écrans mobiles.

## Anti-objectifs

- Couleurs codées en dur qui ignorent l'accent de l'école ou cassent le mode sombre.
- Montrer des boutons qui renvoient 403 (rôles non autorisés).
- Afficher un message d'erreur brut du serveur à la place des boîtes prévues (conflit, dernier parent, anomalie changée).

## Approches considérées

| | Description | Choix |
|---|---|---|
| **1** | Faire évoluer `StudentGuardiansPanel`, nouvelle route `/admin/familles`, appels et hooks rangés comme l'existant, `ConfirmDialog` réutilisé | **Retenue** : un seul bloc Parents, conventions du dépôt |
| 2 | Créer d'abord une petite bibliothèque de composants communs | Écartée : touche toute l'application (domaine du collaborateur) |

## Couleurs (validé : « garde les couleurs de l'école »)

- **Actions et sélection** : jetons du thème `brand` (`bg-brand`, `text-brand`, `border-brand`) et
  `--pf-accent-soft` pour les fonds doux (`bg-[rgb(var(--pf-accent-soft))]`) ; surfaces / textes :
  `bg-surface`, `bg-canvas`, `text-ink`, `text-muted`, `border-line`. Rendu correct dans les 7 accents
  (émeraude, sarcelle, marine, indigo, violet, ambre, cuivre) et en mode sombre.
- **États (identiques pour toutes les écoles)** : rouge = bloque les SMS, ambre = à vérifier, gris = information.
  Classes Tailwind `red-600 / amber-600 / slate-500` avec variantes `dark:`.
- Les nouveaux éléments du bloc Parents n'utilisent **pas** `PROFILE_BTN_PRIMARY` (émeraude codé en dur) mais
  des classes équivalentes en `brand`. Le cadre (`ProfileCard`) reste celui de la fiche.

## Écran 1 — bloc « Parents » (maquette A)

En-tête : titre « Parents », boutons **« Relier à un frère / une sœur »** (contour accent) et **« + Ajouter »**
(plein accent), bouton Actualiser existant.

Chaque parent (une ligne / carte) :
- avatar initiales (fond accent doux), nom, badge **« Principal »**, téléphone, canal ;
- ligne **« Aussi parent de : YORAN (P5A), … »** — lien vers la fiche de chaque enfant ;
- boutons visibles **« Changer de numéro »** (secondaire) et **« Retirer »** (rouge).

Boîtes :
- **Ajouter** (formulaire existant) et **Changer de numéro** (téléphone, prénom / nom facultatifs) : sur
  409 `GUARDIAN_PHONE_CONFLICT`, ouvrir la **boîte de conflit** de la maquette (encadré ambre : « X utilise
  déjà le 0995 120 980. Il est parent de : … » ; « Vous avez saisi Y. Est-ce la même personne ? » ;
  boutons **« Non, c'est un autre parent »** → renvoi avec `create_separate_parent`, **« Oui, relier à X »**
  → renvoi avec `link_existing`). Le conflit est lu dans `error.details.details`.
- **Retirer** : `ConfirmDialog` (variante danger). Si le serveur répond 409 `LAST_GUARDIAN`, rouvrir la boîte
  avec motif obligatoire et renvoyer `confirmNoParentLeft: true` + `reason`.
- **Relier à un frère / une sœur** : recherche d'un élève de l'école par une **recherche propre au bloc**, branchée
  sur la recherche admin des élèves (`studentsApi`) — `components/ui/student-picker.tsx` appelle l'API super-admin
  (403 pour IT / ADMIN / MANAGER) et n'est pas modifié,
  aperçu de ses parents, confirmation ; afficher le résultat (« 1 parent relié, 1 déjà présent »).
  409 `SIBLING_HAS_NO_GUARDIAN` → message dédié.
- Après chaque succès : invalider la liste des parents de l'élève **et** celle des enfants concernés
  (frère / sœur), toast de confirmation.

**Visibilité** : boutons de correction (Changer de numéro, Retirer, Relier) seulement pour
IT, ADMIN, MANAGER, SUPER_ADMIN ; les autres rôles voient la liste en lecture seule.

**Donnée manquante côté backend** : la ligne « Aussi parent de » exige que `GET /admin/students/:id/guardians`
renvoie, pour chaque parent, `otherChildren: [{ id, name, className }]` (élèves actuels de la même école, hors
élève courant). **Petite PR backend préalable** (ajout de champ, réponse rétrocompatible, testée). Le type web
`StudentGuardian` est aligné sur la réponse réelle (`parentId`, et non `id`).

## Écran 2 — page « Familles à vérifier » (maquette A)

Route `src/app/(admin)/admin/familles/page.tsx`, entrée de menu **« Familles à vérifier »** dans la section
Élèves (menus admin et IT), entrée masquée pour les rôles non autorisés. **Pastille rouge** = nombre de
signalements qui bloquent les SMS, lue **uniquement dans le cache** de la requête de la page (aucun appel depuis
le menu : la détection est coûteuse) ; elle apparaît donc après une première visite de la page dans la session.

- En-tête : titre, nom de l'école, « mis à jour à l'instant », case **« Afficher les écartés »**
  (`includeDismissed=true`).
- **3 compteurs** : « Bloquent les SMS » (rouge : même numéro / noms différents, sans parent, sans
  téléphone, numéro invalide), « À vérifier » (ambre : jumeaux / doublons, nom presque identique, numéros
  proches), « Format du numéro » (gris : sans +243).
- **Onglets** (un par code, dans l'ordre du serveur, avec compteur ; onglet actif en accent) ; onglets à 0
  masqués ; premier onglet non vide sélectionné.
- **Cartes** : bordure gauche de la couleur d'état, titre (numéro formaté ou date + numéro selon le code),
  sous-titre explicatif, **pastilles élèves** (prénom + classe, lien vers la fiche), parents nommés si
  présents, bouton **« C'est normal… »** → `ConfirmDialog` avec motif obligatoire ; 409 `ANOMALY_CHANGED`
  → toast « La situation a changé » + rechargement.
- États vides (« Aucune anomalie : les familles de l'école sont cohérentes »), chargement (squelettes),
  erreur (message + réessayer).
- Lot important (centaines de « sans +243 ») : pagination simple côté client (50 par onglet, « Afficher plus »).

## Compatibilité avec un backend en retard (décision : une seule PR web qui s'adapte)

Le collaborateur peut fusionner avant le déploiement des PR backend :
- `otherChildren` absent de la réponse → la ligne « Aussi parent de » n'est pas affichée ;
- routes #116 absentes (404 sur retirer / changer / relier) → message « Fonction disponible après la mise à
  jour du serveur », rien d'autre ne casse ;
- `GET /admin/families/anomalies` en 404 → la page affiche « Cette page sera disponible après la mise à jour
  du serveur » (pas d'erreur brute), l'entrée de menu se masque pour le reste de la session.
  Une sonde au chargement du menu n'est pas possible sans route légère ; l'entrée est donc visible jusqu'à la
  première visite si le backend n'est pas à jour.

## Tests

Le dépôt web teste la logique pure (`jest`, environnement node, fichiers `.ts`). Toute logique non visuelle
est extraite dans des fichiers `.ts` testés : regroupement par gravité et compteurs, titres de carte par code,
lecture du conflit dans l'erreur Axios (`error.details.details`), choix de l'onglet par défaut, droits
d'affichage des actions. Les composants sont vérifiés par `tsc`, `next lint` et `next build`, puis à la main
(navigateur) sur les 7 accents et en mode sombre.

## Laissé au constructeur

Découpage des composants, libellés exacts secondaires, icônes (lucide), animations.

## Livraison

1. PR backend `otherChildren` (fusion par l'utilisateur après CI verte).
2. PR web `feat/web-parents-familles` vers `main` : **le collaborateur fusionne** (Vercel).
   La page Familles suppose la PR backend #117 déployée.
