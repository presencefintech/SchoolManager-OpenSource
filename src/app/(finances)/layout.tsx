'use client'

import Link from 'next/link'
import Image from 'next/image'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  LayoutDashboard, DollarSign, Users, Search, BookOpen, LogOut, Banknote,
  CalendarCheck, RotateCcw,   ClipboardCheck, BarChart3, Radio,
  QrCode, LineChart, Bell, FileSpreadsheet, Sparkles, FileText, Wallet, Layers3, Smartphone,
  Menu, X, PiggyBank, HeartHandshake, HandCoins, ReceiptText, Scale,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { ThemePicker } from '@/components/theme/theme-picker'
import { useAuth } from '@/providers/auth-provider'
import { ROLE_HOME, pathAllowedForRole } from '@/types/auth'
import { EmailVerificationBanner } from '@/components/auth/email-verification-banner'
import { ManagerSpaceSwitcher } from '@/components/nav/ManagerSpaceSwitcher'
import { FinanceRealtimeProvider, useFinanceRealtimeStatus } from '@/lib/finance/hooks/finance-realtime-provider'

type NavLink = { label: string; href: string; icon: React.ElementType; roles?: string[] }

const NAV_LINKS: NavLink[] = [
  { label: 'Dashboard', href: '/finances/dashboard', icon: LayoutDashboard },
  { label: 'Intelligence', href: '/finances/intelligence', icon: Sparkles },
  { label: 'Caisse', href: '/finances/caisse', icon: Banknote },
  { label: 'Paiements', href: '/finances/paiements', icon: DollarSign },
  { label: 'Vérifications', href: '/finances/verifications', icon: ClipboardCheck },
  { label: 'Déclarations SMS', href: '/finances/declarations', icon: Smartphone },
  { label: 'Débiteurs', href: '/finances/debiteurs', icon: Users },
  { label: 'Relances', href: '/finances/relances', icon: Bell },
  { label: 'Suivi financier', href: '/finances/suivi-financier', icon: BarChart3 },
  { label: 'Rapports', href: '/finances/rapports', icon: LineChart },
  { label: 'Situation mensuelle', href: '/finances/rapports/situation-mensuelle', icon: FileText },
  { label: 'Demandes de dépense', href: '/finances/decaissements', icon: ReceiptText },
  { label: 'Avances au personnel', href: '/finances/avances', icon: HandCoins, roles: ['FINANCE', 'ADMIN'] },
  { label: 'Contrôles de caisse', href: '/finances/controles-caisse', icon: Scale },
  { label: 'Dépenses', href: '/finances/depenses', icon: Wallet },
  { label: 'Budget', href: '/finances/budget', icon: PiggyBank },
  { label: 'Bourses', href: '/finances/bourses', icon: HeartHandshake },
  { label: 'Exports', href: '/finances/exports', icon: FileSpreadsheet },
  { label: 'Remboursements', href: '/finances/remboursements', icon: RotateCcw },
  { label: 'Transactions', href: '/finances/transactions', icon: Search },
  { label: 'Frais par classe', href: '/finances/frais-annuels-classes', icon: Layers3 },
  { label: 'Classes', href: '/finances/classes', icon: BookOpen },
  { label: 'Clôture', href: '/finances/cloture', icon: CalendarCheck },
  { label: 'Vérifier reçu', href: '/verify', icon: QrCode },
]

const NAV_SCROLL =
  'flex-1 basis-0 min-h-0 overflow-y-auto overscroll-contain ' +
  '[scrollbar-gutter:stable] [scrollbar-width:thin] [scrollbar-color:#a1a1aa_transparent] ' +
  '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full ' +
  '[&::-webkit-scrollbar-thumb]:bg-zinc-400/80 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-500 ' +
  '[&::-webkit-scrollbar-track]:bg-zinc-100/60'

function FinanceNav() {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const { status: realtimeStatus } = useFinanceRealtimeStatus()
  const queryClient = useQueryClient()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : 'FI'

  // Un rôle restreint à une sous-page (ex. Admin → /finances/depenses seulement)
  // ne doit pas voir les liens de l'espace Finance qu'il ne peut pas ouvrir.
  const visibleLinks = user
    ? NAV_LINKS.filter((link) => pathAllowedForRole(user.role, link.href) && (!link.roles || link.roles.includes(user.role)))
    : NAV_LINKS
  // Logo / profil : un rôle venu d'un autre espace (Admin, préfet, promoteur) y retourne.
  const homeHref =
    user && !pathAllowedForRole(user.role, '/finances/dashboard')
      ? ROLE_HOME[user.role]
      : '/finances/dashboard'
  const profileHref =
    user && !pathAllowedForRole(user.role, '/finances/profil-securite')
      ? user.role === 'DIRECTOR'
        ? '/director/profil-securite'
        : '/admin/profil-securite'
      : '/finances/profil-securite'

  function handleLogout() {
    queryClient.clear()
    logout()
  }

  return (
    <>
      {/* Barre mobile — hamburger + logo, masquée en desktop */}
      <div className="pf-chrome lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center gap-3 px-4 h-14 bg-white border-b border-slate-200">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 -ml-2 rounded-lg text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100 transition-colors"
          aria-label="Ouvrir le menu"
        >
          <Menu size={20} />
        </button>
        <Link href={homeHref} className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 flex-shrink-0">
            <Image src="/logo-icon-transparent.png" alt="SchoolManager" width={24} height={24} className="h-full w-full object-contain" />
          </div>
          <p className="text-sm font-semibold text-zinc-900 truncate">SchoolManager</p>
          {realtimeStatus === 'live' && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 ring-1 ring-emerald-100 flex-shrink-0">
              <Radio size={8} />
              LIVE
            </span>
          )}
        </Link>
      </div>

      {/* Fond assombri derrière le tiroir mobile */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'pf-chrome fixed top-0 left-0 h-dvh max-h-screen w-64 z-50 flex flex-col overflow-hidden',
          'bg-white lg:bg-white/95 lg:backdrop-blur-md',
          'border-r border-slate-200',
          'shadow-[1px_0_16px_rgba(0,0,0,0.05)]',
          'transition-transform duration-200 ease-out lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex-shrink-0">
          <div className="flex items-center justify-between gap-2 px-6 py-4">
            <Link href={homeHref} className="flex items-center gap-3.5 min-w-0 group">
              <div className="w-8 h-8 flex-shrink-0">
                <Image src="/logo-icon-transparent.png" alt="SchoolManager" width={32} height={32} className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 leading-tight truncate">SchoolManager</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <p className="text-[11px] text-zinc-400 leading-tight">Finance Premium · RDC</p>
                  {realtimeStatus === 'live' && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
                      <Radio size={8} />
                      LIVE
                    </span>
                  )}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden flex-shrink-0 p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-50 hover:text-zinc-700 transition-colors"
              aria-label="Fermer le menu"
            >
              <X size={18} />
            </button>
          </div>
          <div className="mx-5 h-px bg-zinc-100" />
          <ManagerSpaceSwitcher />
        </div>

        <nav className={cn('px-3 py-2 space-y-0.5', NAV_SCROLL)} aria-label="Menu finance">
          {visibleLinks.map(({ label, href, icon: Icon }) => {
            const active = pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                  active
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50',
                )}
              >
                <Icon
                  size={16}
                  className={cn('flex-shrink-0 transition-colors', active ? 'text-emerald-400 dark:text-emerald-700' : 'text-slate-400')}
                />
                {label}
              </Link>
            )
          })}
        </nav>

        <div className="flex-shrink-0 border-t border-zinc-100 bg-white lg:bg-white/95">
          <div className="px-4 py-3">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">Thème</span>
              <ThemePicker compact />
            </div>
            <Link
              href={profileHref}
              className="flex items-center gap-3 mb-2 rounded-xl px-1 py-1 hover:bg-zinc-50 transition-colors group"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center ring-1 ring-emerald-200/80 flex-shrink-0">
                <span className="text-xs font-bold text-emerald-700">{initials}</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-700 truncate leading-tight group-hover:text-emerald-700">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-[11px] text-zinc-400 truncate leading-tight">Profil &amp; sécurité</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-all"
            >
              <LogOut size={15} />
              Déconnexion
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

export default function FinancesLayout({ children }: { children: React.ReactNode }) {
  return (
    <FinanceRealtimeProvider>
      <div className="flex min-h-screen">
        <FinanceNav />
        <main className="flex-1 min-w-0 pt-14 lg:pt-0 lg:ml-64 min-h-screen bg-canvas">
          <EmailVerificationBanner />
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    </FinanceRealtimeProvider>
  )
}
