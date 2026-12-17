# Caisse guichet — refonte visuelle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Appliquer le design system (bandeau vert, statistiques, onglets, composants partagés) à `/finances/caisse` sans toucher à la logique.

**Architecture:** La page garde tout son état, ses hooks et ses handlers. Le rendu est découpé : helpers purs testés (`lib/finance/caisse-view.ts`), composants visuels (`components/finance/caisse/caisse-ui.tsx`), puis réécriture du JSX de la page en bandeau + onglets.

**Tech Stack:** Next.js 15, React, Tailwind, lucide-react, Jest.

**Spec:** `docs/superpowers/specs/2026-11-13-caisse-guichet-design.md`

## Global Constraints
- Aucun changement de hook, d'appel API, de payload ni de handler (`handleOpen`, `handleClose`, `handleAddMovement`, `handleExport`, `handleReportPdf`, `handleSubmitToPromoter`).
- Réutiliser `ListHero`, `HeroStat`, `HERO_BTN_PRIMARY`, `HERO_BTN_GLASS`, `ListTabs`, `ListEmpty`, `LIST_TH`, `LIST_ROW` (`components/admin/shared/list-ui.tsx`) et `SettingsCard`, `SettingsField`, `SettingsToggleRow`, `SETTINGS_INPUT` (`components/admin/settings/settings-ui.tsx`).
- Textes en français ; l'ouverture reprend « le fond laissé dans le tiroir » (règle backend #89).

## Review Focus
- Caisse fermée : l'historique reste accessible (sous la carte d'ouverture).
- Résultat de clôture affiché après passage de « ouverte » à « fermée » (bandeau d'alerte hors onglets).
- `lastClose.carriedFloat` absent (backend pas encore déployé) → repli sur `suggested`.
- Type de mouvement inconnu → libellé brut affiché.
- Mobile : bandeau et onglets sans débordement horizontal (`ListTabs` défile).

---

### Task 1: Helpers d'affichage

**Files:**
- Create: `src/lib/finance/caisse-view.ts`
- Modify: `src/types/finance.ts` (`lastClose.carriedFloat?: number`)
- Test: `src/lib/finance/__tests__/caisse-view.test.ts`

**Interfaces — Produces:**
- `carriedFloatOf(s: { suggested: number; lastClose?: { carriedFloat?: number } | null }): number`
- `movementTypeLabel(type: string): string` — VERSEMENT → « Versement banque », RENFLOUEMENT → « Renflouement », RETRAIT_TRESORERIE → « Retrait trésorerie », sinon brut.
- `type CaisseTab = 'session' | 'mouvements' | 'cloture' | 'historique'`

- [ ] Tests : `carriedFloatOf` renvoie `carriedFloat` s'il existe, `suggested` sinon ; `movementTypeLabel` couvre les 3 types + inconnu.
- [ ] Lancer `npx jest src/lib/finance/__tests__/caisse-view.test.ts` → FAIL, implémenter, → PASS.

### Task 2: Composants visuels

**Files:**
- Create: `src/components/finance/caisse/caisse-ui.tsx`

**Interfaces — Produces:**
- `DenomPad({ currency, counts, onChange, fxHint })` — même contrat que l'actuel, grille de pastilles, total en en-tête.
- `CaisseNotice({ tone: 'info' | 'success' | 'warn' | 'danger', icon?, children })`
- `DESK_SPECIALTY_LABEL`

### Task 3: Page en bandeau + onglets

**Files:**
- Modify: `src/app/(finances)/finances/caisse/page.tsx`

- [ ] Bandeau `ListHero` (actions identiques) + 4 `HeroStat` ; caisse fermée : dernière clôture / fond repris.
- [ ] Alertes (promoteur, export, résultat de clôture, soumission) en `CaisseNotice`.
- [ ] Caisse fermée : carte d'ouverture + historique. Ouverte : `ListTabs` Session / Mouvements / Clôture / Historique.
- [ ] Cases à cocher → `SettingsToggleRow` (même état).
- [ ] `npm run type-check`, `npm run lint`, `npm test` verts ; commit ; PR.
