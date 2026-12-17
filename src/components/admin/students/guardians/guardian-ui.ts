/**
 * Classes du bloc « Parents » aux couleurs de l'école (accent `brand` choisi par l'école).
 * Les états gardent des couleurs fixes : rouge (retirer), ambre (vérification).
 */

const BTN = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'

export const GUARDIAN_BTN_PRIMARY = `${BTN} bg-brand text-white shadow-sm hover:bg-brand/90`
export const GUARDIAN_BTN_OUTLINE = `${BTN} border border-brand/60 bg-white text-brand hover:bg-brand/5`
export const GUARDIAN_BTN_SECONDARY = `${BTN} border border-zinc-200 bg-white font-medium text-zinc-700 hover:bg-zinc-50`
export const GUARDIAN_BTN_DANGER = `${BTN} border border-red-200 bg-white font-medium text-red-600 hover:bg-red-50`

/** Fond doux de l'accent (avatar, badge « Principal »). */
export const ACCENT_SOFT = 'bg-[rgb(var(--pf-accent-soft))] text-brand'

export const GUARDIAN_INPUT =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

export const GUARDIAN_LABEL = 'mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-zinc-500'

export function initials(firstName?: string | null, lastName?: string | null): string {
  return `${firstName?.trim()?.[0] ?? ''}${lastName?.trim()?.[0] ?? ''}`.toUpperCase() || '?'
}
