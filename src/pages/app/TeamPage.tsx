import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  Clock3,
  Mail,
  MoreHorizontal,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import { EmptyState } from '@/components/domain/EmptyState'
import { ConfirmDialog } from '@/components/domain/ConfirmDialog'
import { InviteMemberDialog } from '@/components/domain/InviteMemberDialog'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useMembers, usePermissions } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/lib/constants'
import { initials } from '@/lib/utils'
import type { OrganizationMember, Role } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const EDITABLE_ROLES: Role[] = ['ORG_ADMIN', 'OPERATOR', 'VIEWER']

export default function TeamPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Team management'))
  const { profile } = useAuth()
  const { can } = usePermissions()
  const { data: members = [], isLoading } = useMembers()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [role, setRole] = useState('all')
  const [removing, setRemoving] = useState<OrganizationMember | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return members.filter((member) => {
      if (status !== 'all' && member.status !== status) return false
      if (role !== 'all' && member.role !== role) return false
      if (!term) return true
      return `${member.fullName} ${member.email} ${member.jobTitle ?? ''}`.toLowerCase().includes(term)
    })
  }, [members, search, status, role])

  const roleMutation = useMutation({
    mutationFn: async ({ member, nextRole }: { member: OrganizationMember; nextRole: Role }) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      if (member.userId === profile.id) throw new Error('Change your own role from a separate administrator account.')
      const updated = await repository.updateMember(member.id, { role: nextRole })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'team',
        message: `Role changed — ${member.fullName}`,
        detail: `${ROLE_LABEL[member.role]} → ${ROLE_LABEL[nextRole]}.`,
        severity: 'warning',
      })
      return updated
    },
    onSuccess: () => {
       toast({ title: t('Role updated'), description: t('The new role is now enforced for future actions.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
    onError: (error) =>
      toast({
         title: t('Unable to update role'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const statusMutation = useMutation({
    mutationFn: async ({ member, nextStatus }: { member: OrganizationMember; nextStatus: OrganizationMember['status'] }) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      if (member.userId === profile.id) throw new Error('You cannot suspend your own account.')
      return repository.updateMember(member.id, { status: nextStatus })
    },
    onSuccess: () => {
       toast({ title: t('Member status updated'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
    },
    onError: (error) =>
      toast({
         title: t('Unable to update member'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const removeMutation = useMutation({
    mutationFn: async (member: OrganizationMember) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      if (member.userId === profile.id) throw new Error('You cannot remove your own account.')
      await repository.removeMember(member.id)
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'team',
        message: `Member removed — ${member.fullName}`,
        detail: `${member.email} no longer has access to this organization.`,
        severity: 'warning',
      })
    },
    onSuccess: () => {
       toast({ title: t('Member removed'), description: t('Organization access was revoked.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
      setRemoving(null)
    },
    onError: (error) =>
      toast({
         title: t('Unable to remove member'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Team management"
        description="Organization-scoped access for safety operators, administrators and read-only reviewers."
        actions={
          can('team.manage') ? (
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus /> Invite member
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Members" value={members.length} icon={UserRound} hint="Organization accounts" />
        <StatCard label="Active" value={members.filter((member) => member.status === 'active').length} icon={Check} tone="safe" hint="Can access workspace" />
        <StatCard label="Invited" value={members.filter((member) => member.status === 'invited').length} icon={Clock3} tone="warning" hint="Awaiting acceptance" />
        <StatCard label="Administrators" value={members.filter((member) => member.role === 'ORG_ADMIN' || member.role === 'SUPER_ADMIN').length} icon={ShieldCheck} tone="accent" hint="Can manage access" />
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
               <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-8" placeholder={t('Search name, email or job title…')} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="sm:w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('All roles')}</SelectItem>
                  {Object.entries(ROLE_LABEL).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                       {t(label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="sm:w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('All statuses')}</SelectItem>
                   <SelectItem value="active">{t('Active')}</SelectItem>
                   <SelectItem value="invited">{t('Invited')}</SelectItem>
                   <SelectItem value="suspended">{t('Suspended')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
             <p className="px-4 py-12 text-center text-xs text-ink-faint">{t('Loading organization members…')}</p>
          ) : filtered.length === 0 ? (
            <EmptyState icon={UserCog} title="No members match these filters" description="Invite a colleague or clear the search and role filters." />
          ) : (
            <div className="divide-y divide-border/60">
              {filtered.map((member) => {
                const isCurrent = member.userId === profile?.id
                return (
                  <div key={member.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback>{initials(member.fullName || member.email)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                           <p className="truncate text-xs font-semibold text-ink">{member.fullName || t('Pending member')}</p>
                           {isCurrent ? <Badge variant="default">You</Badge> : null}
                          <Badge variant={member.status === 'active' ? 'safe' : member.status === 'invited' ? 'warning' : 'danger'}>
                            {member.status === 'active' ? <Check className="h-3 w-3" /> : member.status === 'invited' ? <Clock3 className="h-3 w-3" /> : <X className="h-3 w-3" />}
                             {t(member.status)}
                          </Badge>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-ink-faint">
                          <span>{member.email}</span>
                          {member.jobTitle ? <><span>·</span><span>{member.jobTitle}</span></> : null}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:w-[290px] sm:justify-end">
                      {member.role === 'SUPER_ADMIN' ? (
                               <Badge variant="outline">{t(ROLE_LABEL[member.role])}</Badge>
                      ) : (
                        <Select
                          value={member.role}
                          onValueChange={(value) => roleMutation.mutate({ member, nextRole: value as Role })}
                          disabled={!can('team.manage') || isCurrent || roleMutation.isPending}
                        >
                          <SelectTrigger className="w-[165px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {EDITABLE_ROLES.map((entry) => (
                              <SelectItem key={entry} value={entry}>
                                {ROLE_LABEL[entry]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      {can('team.manage') ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                           <Button variant="ghost" size="icon-sm" aria-label={t('Actions for {{name}}', { name: member.fullName })}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem disabled>
                              <Mail /> {member.email}
                            </DropdownMenuItem>
                            {!isCurrent && member.status !== 'suspended' ? (
                              <DropdownMenuItem onClick={() => statusMutation.mutate({ member, nextStatus: 'suspended' })}>
                                <X /> Suspend access
                              </DropdownMenuItem>
                            ) : null}
                            {!isCurrent && member.status === 'suspended' ? (
                              <DropdownMenuItem onClick={() => statusMutation.mutate({ member, nextStatus: 'active' })}>
                                <Check /> Restore access
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem disabled={isCurrent} className="text-danger focus:text-danger" onClick={() => setRemoving(member)}>
                              <Trash2 /> Remove member
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                    <p className="hidden max-w-[240px] text-right text-[9px] leading-relaxed text-ink-faint xl:block">
                       {t(ROLE_DESCRIPTION[member.role])}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3 text-[10px] leading-relaxed text-ink-faint">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
         <p>{t('Membership and organization isolation are enforced by Supabase RLS in live mode. The demo workspace uses the same repository boundary with local persistence.')}</p>
      </div>

      <InviteMemberDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => { if (!open) setRemoving(null) }}
         title={removing ? t('Remove {{name}}?', { name: removing.fullName }) : t('Remove member?')}
         description={t('This revokes the member’s organization access. Their historical activity remains in the audit log.')}
         confirmLabel={t('Remove member')}
        tone="danger"
        pending={removeMutation.isPending}
        onConfirm={() => { if (removing) removeMutation.mutate(removing) }}
      />
    </div>
  )
}
