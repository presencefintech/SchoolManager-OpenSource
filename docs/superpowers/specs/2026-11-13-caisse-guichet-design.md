# Caisse guichet (/finances/caisse) — refonte visuelle

## Pourquoi
L'écran du caissier est une longue page (≈1 560 lignes) restée sur l'ancien en-tête
`FinancePageHeader`, alors qu'Élèves, Inscriptions, Classes, Présences et Paramètres
ont adopté le bandeau vert, les statistiques en tête et les composants partagés.
Objectif : même standard visuel, page structurée, billetage USD / FC plus clair.

## Objectifs
- Bandeau vert `ListHero` + 4 `HeroStat` (remplacent la rangée de `KpiCard`).
- Caisse fermée : une carte « Ouvrir la caisse » (guichets, fond repris verrouillé,
  billetage USD / FC, bouton principal).
- Caisse ouverte : onglets `ListTabs` — Session · Mouvements de fonds ·
  Clôture (rapport Z) · Historique.
- Alertes, boutons, champs et billetage harmonisés (icônes, survol, désactivé).

## Non-objectifs / anti-objectifs
- Aucune logique métier, aucun appel API, aucun payload modifié. Les handlers
  (`handleOpen`, `handleClose`, mouvements, exports) restent tels quels.
- Pas de nouvelle fonction côté backend.
- Échec si un caissier ne retrouve plus une action existante.

## Approches considérées
1. **Onglets quand la caisse est ouverte** (retenue par l'utilisateur) : page courte,
   un bloc à la fois, comme Paramètres.
2. Page unique restylée : moins de changement, mais reste très longue.
3. Fenêtres modales pour mouvements / clôture : casse l'habitude de saisie et cache
   l'état de la session.

## Décisions
- Composants : `ListHero`, `HeroStat`, `HERO_BTN_*`, `ListTabs`, `ListEmpty`
  (`components/admin/shared/list-ui.tsx`) ; carte de section façon `SettingsCard`.
- Le bandeau est pleine largeur, hors `FinancePageShell` ; le contenu reste dedans.
- Onglet « Historique » accessible aussi caisse fermée (sous la carte d'ouverture).
- Fond repris : affiche `lastClose.carriedFloat` s'il existe (backend #89), sinon
  `suggested` — champ ajouté en optionnel au type.
- Onglet par défaut : Session ; ancre d'URL non requise (choix du constructeur).

## Laissé au constructeur
Découpage en sous-composants dans `components/finance/caisse/`, libellés exacts,
squelette de chargement.
