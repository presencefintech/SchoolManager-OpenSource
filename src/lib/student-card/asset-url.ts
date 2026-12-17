/** Résolution des adresses de fichiers (photos, logos) — sans dépendance lourde, utilisable partout. */

/** Résout une URL relative backend (/uploads/…) vers le proxy authentifié Next */
export function normalizeAssetUrl(url: string): string {
  if (url.startsWith('data:') || url.startsWith('blob:')) return url
  // Photos du bucket privé : toujours via le proxy same-origin (évite CORS sur l'URL absolue du backend)
  const storageIdx = url.indexOf('/api/v1/storage/o/')
  if (storageIdx >= 0 && typeof window !== 'undefined') {
    return `${window.location.origin}${url.slice(storageIdx)}`
  }
  if (/^https?:\/\//i.test(url)) return url
  if (typeof window !== 'undefined' && url.startsWith('/uploads/')) {
    return `${window.location.origin}/api${url}`
  }
  if (typeof window !== 'undefined' && url.startsWith('/')) {
    return `${window.location.origin}${url}`
  }
  return url
}

/** Adresse à afficher telle quelle : même chemin que la photo du profil, sans passer par une data-URL. */
export function directPhotoUrl(url: string): string {
  if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) return url
  return normalizeAssetUrl(url)
}
