'use client'

import { BellRing, Loader2, MessageCircle, MessageSquareText, Send, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SETTINGS_CARD, SettingsCard, SettingsToggleRow } from './settings-ui'
import { useSchoolMessaging, useUpdateSchoolMessaging } from '@/lib/hooks/use-admin'

export function SchoolMessagingSettings() {
  const { data, isLoading } = useSchoolMessaging()
  const update = useUpdateSchoolMessaging()

  if (isLoading || !data) {
    return (
      <div className={cn(SETTINGS_CARD, 'p-8 text-center')}>
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-zinc-400" />
      </div>
    )
  }

  return (
    <SettingsCard
      icon={Send}
      tone="sky"
      title="Canaux de notification"
      description="Désactiver un canal évite tout appel API (WhatsApp / SMS) et donc tout frais. Le quota SMS est géré par le super-admin."
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-50 px-2.5 py-1 text-xs font-semibold text-zinc-700 ring-1 ring-zinc-200">
          <MessageSquareText className="h-3.5 w-3.5" />
          Crédit SMS : {data.smsBalance == null ? 'illimité' : data.smsBalance}
          {data.allowSmsOverdraft ? ' · découvert autorisé' : ''}
        </span>
      }
    >
      <div className="divide-y divide-zinc-100">
        <SettingsToggleRow
          icon={MessageCircle}
          label="WhatsApp"
          description="Canal payant — désactivé par défaut"
          checked={data.enableWhatsapp}
          disabled={update.isPending}
          onChange={(enableWhatsapp) => void update.mutateAsync({ enableWhatsapp })}
        />
        <SettingsToggleRow
          icon={Smartphone}
          label="SMS"
          description="Repli si WhatsApp est indisponible ou désactivé"
          checked={data.enableSms}
          disabled={update.isPending}
          onChange={(enableSms) => void update.mutateAsync({ enableSms })}
        />
        <SettingsToggleRow
          icon={BellRing}
          label="Push"
          description="Notifications de l’application (sans frais SMS / WhatsApp)"
          checked={data.enablePush}
          disabled={update.isPending}
          onChange={(enablePush) => void update.mutateAsync({ enablePush })}
        />
      </div>
    </SettingsCard>
  )
}
