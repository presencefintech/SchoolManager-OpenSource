'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import {
  LogOut, LayoutDashboard, GraduationCap, Users, UserPlus,
  ShieldAlert, BookOpen, Activity, Wallet, Mail, School,
  Settings, CreditCard, FileText, Clock, Shield, Building2, Network,
  Bell, Monitor, FolderOpen, Gavel, ChevronDown, RotateCcw, Fingerprint, UserCircle, QrCode, BarChart3, Megaphone, CalendarClock, CalendarDays, Layers, Inbox, ClipboardList, Contact, Layers3, Smartphone, Upload, Ticket,
  Menu, X, BadgeCheck, NotebookPen, Calculator, Lock, ScrollText, LifeBuoy, Award, PackagePlus,
  BadgePercent, SlidersHorizontal, FolderTree, UsersRound, Tags,
  Stamp, CalendarRange, Sigma, Eye,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { ThemePicker } from '@/components/theme/theme-picker'
import { useAuth } from '@/providers/auth-provider'
import { useDisbursementInbox } from '@/lib/hooks/use-disbursements'
import { getAuthToken, getAuthSchoolId } from '@/lib/api/auth-storage'
import { isItDesk, isManagerRole, type UserRole } from '@/types/auth'
import { ManagerSpaceSwitcher } from '@/components/nav/ManagerSpaceSwitcher'
import { canCorrectGuardians } from '@/lib/admin/guardians/guardian-errors'
import { severityTotals, type AnomalyCounts } from '@/lib/admin/families/family-anomalies'
import { familiesAnomaliesKey, isFamiliesUnavailable } from '@/lib/admin/families/families-query'
import { canApproveCategoryChanges, canReviewCategories } from '@/lib/admin/student-categories/permissions'
import { useCategoryReviewCounts } from '@/lib/admin/student-categories/hooks'
import {
  dashboardApi, studentsApi,
  presencesApi, financeApi,
} from '@/lib/admin/api'

type SubLink = { label: string; href: string; icon: React.ElementType }
type NavLink = {
  label: string
  href: string
  icon: React.ElementType
  children?: SubLink[]
  /** Lien réservé à certains rôles (sinon visible par tous ceux qui voient la section). */
  visible?: (role?: UserRole) => boolean
  /** Pastille de compteur. */
  badge?: 'families' | 'categories' | 'approvals'
}

/** « Familles à vérifier » : secrétariat (IT), ADMIN, MANAGER, SUPER_ADMIN ; masqué si le serveur n'a pas encore la route. */
const FAMILIES_LINK: NavLink = {
  label: 'Familles à vérifier',
  href: '/admin/familles',
  icon: UsersRound,
  visible: (role) => canCorrectGuardians(role),
  badge: 'families',
}
/** « Catégories à vérifier » : secrétariat, comptabilité, Gérant, Admin ; masqué si le serveur n'a pas la route. */
/** « Approbations » : dépenses soumises et écarts de caisse à trancher (Admin, Promoteur). */
const APPROVALS_LINK: NavLink = {
  label: 'Approbations',
  href: '/admin/finance/approbations',
  icon: Stamp,
  visible: (role) => role === 'ADMIN' || role === 'PROMOTER',
  badge: 'approvals',
}
/** « Vue groupe » : l'argent du groupe par école, $ et FC séparés (Promoteur, Admin). */
const GROUP_VIEW_LINK: NavLink = {
  label: 'Vue groupe',
  href: '/admin/finance/vue-groupe',
  icon: Eye,
  visible: (role) => role === 'ADMIN' || role === 'PROMOTER',
}
const CATEGORIES_LINK: NavLink = {
  label: 'Catégories à vérifier',
  href: '/admin/categories',
  icon: Tags,
  visible: (role) => canReviewCategories(role),
  badge: 'categories',
}
type NavSection = { title?: string; links: NavLink[] }

const NAV_SECTIONS: NavSection[] = [
  {
    links: [
      { label: 'Tableau de bord', href: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Réseau scolaire', href: '/admin/network', icon: Network },
      { label: 'Présences', href: '/admin/presences', icon: Activity },
      { label: 'Tablettes', href: '/admin/devices', icon: Smartphone },
      { label: 'Billets discipline', href: '/admin/discipline/gate-passes', icon: Ticket },
    ],
  },
  {
    title: 'Gestion',
    links: [
      { label: 'Élèves', href: '/admin/students', icon: GraduationCap },
      { label: 'Import photos', href: '/admin/students/batch-photos', icon: Upload },
      { label: 'Doublons & corbeille', href: '/admin/students/merge', icon: Layers3 },
      FAMILIES_LINK,
      CATEGORIES_LINK,
      { label: 'Badges scolaires', href: '/admin/cards', icon: CreditCard },
      { label: 'Cartes parent', href: '/admin/desk?gap=pickup', icon: Contact },
      { label: 'Boîte d\'entrée', href: '/admin/inbox', icon: Inbox },
      { label: 'Pré-inscriptions', href: '/admin/pre-enrollments', icon: UserCircle },
      { label: 'Inscriptions', href: '/admin/enrollments', icon: UserPlus },
      { label: 'Classes', href: '/admin/classes', icon: BookOpen },
      { label: 'Structure de l’école', href: '/admin/structure', icon: FolderTree },
      { label: 'Niveaux RDC', href: '/admin/niveaux', icon: Layers },
      { label: 'Structure de l’année', href: '/admin/structure-annee', icon: CalendarRange },
      { label: 'Maxima des matières', href: '/admin/maxima', icon: Sigma },
      { label: 'Emploi du temps', href: '/admin/schedule', icon: CalendarClock },
      { label: 'Calendrier scolaire', href: '/admin/calendar', icon: CalendarDays },
      { label: 'Devoirs', href: '/admin/devoirs', icon: NotebookPen },
      {
        label: 'Notes',
        href: '/admin/grades/overview',
        icon: Calculator,
        children: [
          { label: 'Vue d’ensemble', href: '/admin/grades/overview', icon: LayoutDashboard },
          { label: 'Cahier de notes', href: '/admin/grades/gradebook', icon: BookOpen },
          { label: 'Périodes', href: '/admin/grades/periods', icon: Lock },
          { label: 'Délibérations', href: '/admin/deliberations', icon: Award },
          { label: 'Journal d’audit', href: '/admin/academic-audit', icon: ScrollText },
          { label: 'Audit notes (détail)', href: '/admin/grades/audit-logs', icon: ScrollText },
        ],
      },
      { label: 'Enseignants', href: '/admin/teachers', icon: School },
      { label: 'Besoins matériels', href: '/admin/needs', icon: PackagePlus },
      { label: 'Personnel', href: '/admin/staff', icon: Users },
      { label: 'Pointage du personnel', href: '/admin/staff-attendance', icon: Fingerprint },
    ],
  },
  {
    title: 'Finances',
    links: [
      GROUP_VIEW_LINK,
      APPROVALS_LINK,
      {
        label: 'Finance', href: '/admin/finance', icon: Wallet,
        children: [
          { label: 'Tableau de bord', href: '/admin/finance', icon: LayoutDashboard },
          { label: 'Rapports', href: '/admin/finance/rapports', icon: BarChart3 },
          { label: 'Frais annuels par classe', href: '/admin/finance/frais-annuels-classes', icon: Layers3 },
          { label: 'Paiements', href: '/admin/finance/paiements', icon: CreditCard },
          { label: 'Contrôle', href: '/admin/finance/controle', icon: ClipboardList },
          { label: 'Déclarations SMS', href: '/admin/finance/declarations', icon: Smartphone },
          { label: 'Remboursements', href: '/admin/finance/remboursements', icon: RotateCcw },
          { label: 'Remises à valider', href: '/admin/finance/remises', icon: BadgePercent },
          { label: 'Seuils de validation', href: '/admin/finance/seuils', icon: SlidersHorizontal },
          { label: 'Factures & Frais', href: '/admin/finance/factures', icon: FileText },
          { label: 'Moratoires', href: '/admin/finance/moratoriums', icon: Clock },
          { label: 'Lots scellés', href: '/admin/finance/scelles', icon: Fingerprint },
          { label: 'Configuration des règlements', href: '/admin/finance/payment-profile', icon: Building2 },
          { label: 'Console groupe', href: '/admin/finance/reseau', icon: Network },
          { label: 'Caisse & fonds', href: '/admin/finance/caisse', icon: Wallet },
          { label: 'Secours', href: '/admin/finance/rescue', icon: LifeBuoy },
          { label: 'Audit & Fraude', href: '/admin/finance/audit', icon: Shield },
          { label: 'Vérifier document', href: '/verify', icon: QrCode },
        ],
      },
    ],
  },
  {
    title: 'Outils',
    links: [
      { label: 'Invitations', href: '/admin/invitations', icon: Mail },
      { label: 'Emails', href: '/admin/email', icon: Mail },
      { label: 'Notifications', href: '/admin/notifications', icon: Bell },
      { label: 'Communiqués', href: '/admin/announcements', icon: Megaphone },
      { label: 'Notifications de présence', href: '/admin/attendance-notifications', icon: Activity },
      { label: 'Fraude', href: '/admin/fraud', icon: ShieldAlert },
      { label: 'Sanctions', href: '/admin/sanctions', icon: Gavel },
      { label: 'Fichiers', href: '/admin/files', icon: FolderOpen },
      { label: 'Import Excel', href: '/admin/import', icon: Upload },
      { label: 'État du système', href: '/admin/monitoring', icon: Monitor },
      { label: 'Vérifier document', href: '/verify', icon: QrCode },
      { label: 'Mon abonnement', href: '/admin/abonnement', icon: BadgeCheck },
      { label: 'Paramètres', href: '/admin/settings', icon: Settings },
      { label: 'Profil & sécurité', href: '/admin/profil-securite', icon: UserCircle },
    ],
  },
]

const IT_NAV_SECTIONS: NavSection[] = [
  {
    title: 'Guichet',
    links: [
      { label: 'Accueil guichet', href: '/admin/desk', icon: LayoutDashboard },
      { label: 'Boîte d\'entrée', href: '/admin/inbox', icon: Inbox },
      { label: 'Inscriptions', href: '/admin/enrollments', icon: UserPlus },
      { label: 'Pré-inscriptions', href: '/admin/pre-enrollments', icon: UserCircle },
      { label: 'Élèves', href: '/admin/students', icon: GraduationCap },
      FAMILIES_LINK,
      CATEGORIES_LINK,
      { label: 'Import photos', href: '/admin/students/batch-photos', icon: Upload },
      { label: 'Badges scolaires', href: '/admin/cards', icon: CreditCard },
      { label: 'Cartes parent', href: '/admin/desk?gap=pickup', icon: Contact },
      { label: 'Classes', href: '/admin/classes', icon: BookOpen },
      { label: 'Dettes / en ordre', href: '/admin/finance/controle', icon: Wallet },
      { label: 'Enseignants', href: '/admin/teachers', icon: School },
      { label: 'Import Excel', href: '/admin/import', icon: Upload },
    ],
  },
  {
    title: 'Consultation',
    links: [
      { label: 'Présences', href: '/admin/presences', icon: Activity },
      { label: 'Emploi du temps', href: '/admin/schedule', icon: CalendarClock },
      { label: 'Calendrier scolaire', href: '/admin/calendar', icon: CalendarDays },
      { label: 'Codes parents', href: '/admin/invitations', icon: Mail },
      { label: 'Communiqués', href: '/admin/announcements', icon: Megaphone },
      { label: 'Fichiers', href: '/admin/files', icon: FolderOpen },
      { label: 'Vérifier document', href: '/verify', icon: QrCode },
      { label: 'Profil & sécurité', href: '/admin/profil-securite', icon: UserCircle },
    ],
  },
]

/** Guichet IT, et Gérant dans sa casquette IT (ses autres espaces : ManagerSpaceSwitcher). */
function navForRole(role?: UserRole): NavSection[] {
  return isItDesk(role) ? IT_NAV_SECTIONS : NAV_SECTIONS
}

function badgeForRole(role?: UserRole): string {
  if (isManagerRole(role)) return 'Gérant · Guichet'
  return role === 'IT' ? 'IT · Guichet' : 'Admin'
}

export function AdminNav() {
  const pathname = usePathname()
  const { user, logout } = useAuth()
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

  const prefetch = useCallback((href: string) => {
    if (!getAuthToken()) return
    if (href === '/admin/dashboard') {
      void queryClient.prefetchQuery({
        queryKey: ['admin', 'stats'],
        queryFn: dashboardApi.getStats,
        staleTime: 30_000,
      })
    } else if (href === '/admin/students') {
      void queryClient.prefetchQuery({
        queryKey: ['admin', 'students', 'dashboard'],
        queryFn: studentsApi.getMainDashboard,
        staleTime: 60_000,
      })
    } else if (href === '/admin/presences') {
      void queryClient.prefetchQuery({
        queryKey: ['admin', 'presences', 'stats'],
        queryFn: presencesApi.getStats,
        staleTime: 30_000,
      })
    } else if (href === '/admin/finance') {
      void queryClient.prefetchQuery({
        queryKey: ['admin', 'finance', 'dashboard'],
        queryFn: financeApi.getStrategicDashboard,
        staleTime: 60_000,
      })
    }
  }, [queryClient])

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : 'AD'
  const sections = navForRole(user?.role)
  // Lu après le montage (stockage de session) : la route n'existe pas encore sur le serveur.
  const [familiesUnavailable, setFamiliesUnavailable] = useState(false)
  useEffect(() => setFamiliesUnavailable(isFamiliesUnavailable()), [pathname])
  const categoryCounts = useCategoryReviewCounts()
  const homeHref = isManagerRole(user?.role)
    ? '/admin/desk'
    : user?.role === 'IT' ? '/admin/inbox' : '/admin/dashboard'
  const badgeLabel = badgeForRole(user?.role)

  return (
    <>
      {/* Barre mobile — hamburger + logo, masquée en desktop */}
      <div
        className="pf-chrome lg:hidden fixed left-0 right-0 z-40 flex items-center gap-3 px-4 h-14 bg-white border-b border-zinc-100"
        style={{ top: 'var(--impersonation-banner-h, 0px)' }}
      >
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
          <p className="text-sm font-bold text-zinc-900 truncate tracking-tight">SchoolManager</p>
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
          'pf-chrome fixed left-0 w-64 z-50 flex flex-col overflow-hidden bg-white border-r border-slate-200 shadow-sm',
          'transition-transform duration-200 ease-out lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        style={{
          top: 'var(--impersonation-banner-h, 0px)',
          height: 'calc(100vh - var(--impersonation-banner-h, 0px))',
        }}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 flex-shrink-0">
          <Link href={homeHref} className="group flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 flex-shrink-0 group-hover:scale-105 transition-transform duration-200">
              <Image src="/logo-icon-transparent.png" alt="SchoolManager" width={32} height={32} className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-900 leading-tight truncate tracking-tight">SchoolManager</p>
              <span className="inline-block text-[10px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full leading-none mt-0.5">
                {badgeLabel}
              </span>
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
        <ManagerSpaceSwitcher className="flex-shrink-0 pb-1" />

        <nav className="flex-1 min-h-0 px-3 py-2 overflow-y-auto overscroll-contain space-y-3 [scrollbar-gutter:stable] [scrollbar-width:thin] [scrollbar-color:#d4d4d8_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-300 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-400 [&::-webkit-scrollbar-track]:bg-transparent">
        {sections.map(({ title, links }) => (
          <div key={title ?? '__root__'}>
            {title && (
              <p className="px-2 pb-1 text-[9px] font-semibold text-zinc-400 uppercase tracking-widest select-none">
                {title}
              </p>
            )}
            <div className="space-y-0.5">
              {links.filter((l) => (!l.visible || l.visible(user?.role)) && !(l.badge === 'families' && familiesUnavailable) && !(l.badge === 'categories' && categoryCounts.unavailable)).map(({ label, href, icon: Icon, children, badge }) => {
                const expanded = !!children && pathname.startsWith(href)
                const active = !children && pathname.startsWith(href)

                return (
                  <div key={href}>
                    <Link
                      href={href}
                      onMouseEnter={() => prefetch(href)}
                      className={cn(
                        'group flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors duration-150',
                        expanded
                          ? 'bg-zinc-50 text-zinc-800'
                          : active
                            ? 'bg-zinc-900 text-white shadow-sm'
                            : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900',
                      )}
                    >
                      <Icon
                        size={15}
                        className={cn(
                          'flex-shrink-0 transition-colors',
                          active ? 'text-emerald-400' : expanded ? 'text-zinc-500' : 'text-zinc-400 group-hover:text-zinc-600',
                        )}
                      />
                      <span className="flex-1 leading-none">{label}</span>
                      {badge === 'families' && <FamiliesNavBadge />}
                      {badge === 'approvals' && <ApprovalsNavBadge />}
                      {badge === 'categories' && (
                        <CategoriesNavBadge
                          needsReview={categoryCounts.needsReview}
                          pending={canApproveCategoryChanges(user?.role) ? categoryCounts.pendingRequests : 0}
                        />
                      )}
                      {children && (
                        <ChevronDown
                          size={12}
                          className={cn('text-zinc-400 transition-transform duration-200', expanded && 'rotate-180')}
                        />
                      )}
                    </Link>

                    {children && expanded ? (
                      <div className="ml-4 pl-3 border-l-2 border-zinc-100 mt-1 mb-1 space-y-0.5">
                        {children.map(({ label: sub, href: subHref, icon: SubIcon }) => {
                          const subActive = subHref === href
                            ? pathname === subHref
                            : pathname.startsWith(subHref)
                          return (
                            <Link
                              key={subHref}
                              href={subHref}
                              className={cn(
                                'flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                                subActive
                                  ? 'bg-zinc-900 text-white'
                                  : 'text-zinc-400 hover:text-zinc-800 hover:bg-zinc-50',
                              )}
                            >
                              <SubIcon
                                size={12}
                                className={cn('flex-shrink-0', subActive ? 'text-emerald-400' : 'text-zinc-300')}
                              />
                              {sub}
                            </Link>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 pb-3 flex-shrink-0 border-t border-zinc-100 pt-2.5 space-y-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 px-1">Thème</span>
          <ThemePicker compact />
        </div>
        <Link
          href="/admin/profil-securite"
          className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-zinc-50 transition-colors group"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0 shadow-sm ring-2 ring-white">
            <span className="text-[10px] font-bold text-white">{initials}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-700 truncate leading-tight group-hover:text-emerald-700">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-[10px] text-zinc-400 truncate leading-tight">Profil &amp; sécurité</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              logout()
            }}
            title="Déconnexion"
            className="p-1.5 rounded-lg text-zinc-300 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
          >
            <LogOut size={13} />
          </button>
        </Link>
        </div>
      </aside>
    </>
  )
}

/** Nombre de signalements qui bloquent les SMS, lu dans le cache de la page (aucun appel réseau depuis le menu). */
/** Demandes de dépense en attente de décision (silencieux si la route n'existe pas encore). */
function ApprovalsNavBadge() {
  const { data } = useDisbursementInbox()
  const n = data?.length ?? 0
  if (!n) return null
  return (
    <span className="rounded-full bg-amber-500 px-1.5 py-px text-[10px] font-bold leading-none text-white">{n > 99 ? '99+' : n}</span>
  )
}

function FamiliesNavBadge() {
  const { data } = useQuery<{ counts: AnomalyCounts }>({
    queryKey: familiesAnomaliesKey(false),
    enabled: false,
  })
  const blocking = data ? severityTotals(data.counts).blocking : 0
  if (!blocking) return null
  return (
    <span className="rounded-full bg-red-500 px-1.5 py-px text-[10px] font-bold leading-none text-white">
      {blocking > 99 ? '99+' : blocking}
    </span>
  )
}

/** Élèves « à vérifier » (ambre) et, pour un Admin, demandes de baisse en attente (bleu). */
function CategoriesNavBadge({ needsReview, pending }: { needsReview: number; pending: number }) {
  const fmt = (n: number) => (n > 99 ? '99+' : String(n))
  return (
    <>
      {pending > 0 && (
        <span
          className="rounded-full bg-sky-600 px-1.5 py-px text-[10px] font-bold leading-none text-white"
          title={`${pending} demande(s) à valider`}
        >
          {fmt(pending)}
        </span>
      )}
      {needsReview > 0 && (
        <span
          className="rounded-full bg-amber-500 px-1.5 py-px text-[10px] font-bold leading-none text-white"
          title={`${needsReview} élève(s) à vérifier`}
        >
          {fmt(needsReview)}
        </span>
      )}
    </>
  )
}
