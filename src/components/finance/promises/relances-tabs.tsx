'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, HandCoins } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/finances/relances', label: 'Calendrier et envois', icon: Bell },
  { href: '/finances/relances/promesses', label: 'Promesses de paiement', icon: HandCoins },
] as const

/** Sous-navigation de la section Relances (le menu latéral garde « Relances » actif sur les deux pages). */
export function RelancesTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="Sections des relances" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
              active ? 'bg-slate-900 text-white shadow-sm' : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900',
            )}
          >
            <Icon size={15} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
