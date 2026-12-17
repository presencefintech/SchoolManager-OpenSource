/**
 * Ouverture de fenêtres (impression, liens externes).
 *
 * Ne jamais passer « noopener » à window.open : la norme impose alors de renvoyer null,
 * même si la fenêtre s'ouvre. On ne peut plus y écrire (fenêtre d'impression vide) et
 * le code croit à tort que les fenêtres sont bloquées. On coupe nous-mêmes le lien
 * `opener`, ce qui garde la même protection.
 */

function detach(win: Window | null): Window | null {
  if (win) {
    try {
      win.opener = null
    } catch {
      /* certains navigateurs refusent l'écriture : sans conséquence */
    }
  }
  return win
}

/** Fenêtre vide du même site, pour y écrire un document à imprimer. null = bloquée par le navigateur. */
export function openBlankWindow(features?: string): Window | null {
  return detach(window.open('', '_blank', features))
}

/** Adresse dans un nouvel onglet (WhatsApp, PDF…). null = bloquée par le navigateur. */
export function openExternalUrl(url: string): Window | null {
  return detach(window.open(url, '_blank'))
}

export const POPUP_BLOCKED_MESSAGE =
  'Le navigateur a bloqué la fenêtre. Autorisez les fenêtres pop-up pour ce site, puis réessayez.'
