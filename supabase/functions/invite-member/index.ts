import { corsHeaders, json, options } from '../_shared/cors.ts'
import { adminClient, optionalEnv, profileForUser, requireOrgRole, requireUser } from '../_shared/supabase.ts'

type InviteInput = {
  organizationId?: string
  email?: string
  fullName?: string
  role?: string
  jobTitle?: string
}

const allowedRoles = new Set(['ORG_ADMIN', 'OPERATOR', 'VIEWER'])

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function memberResponse(row: Record<string, unknown>) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    user_id: row.user_id,
    invited_email: row.invited_email,
    role: row.role,
    status: row.status,
    joined_at: row.joined_at,
    last_active_at: row.last_active_at,
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required.', 405)

  let auth: Awaited<ReturnType<typeof requireUser>>
  try {
    auth = await requireUser(request)
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Authentication required.', 401)
  }

  let input: InviteInput
  try {
    input = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = typeof input?.organizationId === 'string' ? input.organizationId.trim() : ''
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
  const fullName = typeof input?.fullName === 'string' ? input.fullName.trim() : ''
  const role = typeof input?.role === 'string' ? input.role.trim() : ''
  const jobTitle = typeof input?.jobTitle === 'string' ? input.jobTitle.trim() : ''

  if (!organizationId || !email || !fullName || !role) return fail('organizationId, email, fullName, and role are required.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('A valid email address is required.')
  if (fullName.length < 2 || fullName.length > 120 || jobTitle.length > 120) return fail('Name or job title is invalid.')
  if (!allowedRoles.has(role)) return fail('SUPER_ADMIN invitations are not allowed from an organization workspace.')

  try {
    await requireOrgRole(auth.client, organizationId, auth.user.id, ['ORG_ADMIN', 'SUPER_ADMIN'])
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Organization administrator access required.', 403)
  }

  const sb = adminClient()
  const { data: pending, error: pendingError } = await sb
    .from('organization_members')
    .select('*')
    .eq('organization_id', organizationId)
    .eq('status', 'invited')
    .ilike('invited_email', email)
    .maybeSingle()
  if (pendingError) return fail(pendingError.message, 500)
  if (pending) return fail('An invitation for this email is already pending.', 409)

  const { data: users, error: usersError } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (usersError) return fail(usersError.message, 500)
  const existingUser = users.users.find((user) => user.email?.toLowerCase() === email) ?? null

  if (existingUser) {
    const existingProfile = await profileForUser(sb, existingUser.id)
    if (existingProfile?.organization_id && existingProfile.organization_id !== organizationId) {
      return fail('This user already belongs to another organization.', 409)
    }

    const { data: existingMember } = await sb
      .from('organization_members')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('user_id', existingUser.id)
      .maybeSingle()
    if (existingMember) return fail('This user is already a member of the organization.', 409)

    const { data: member, error } = await sb
      .from('organization_members')
      .insert({
        organization_id: organizationId,
        user_id: existingUser.id,
        invited_email: email,
        role,
        status: 'active',
      })
      .select('*')
      .single()
    if (error || !member) return fail(error?.message ?? 'Unable to add member.', 500)

    await sb
      .from('profiles')
      .update({ organization_id: organizationId, role, job_title: jobTitle || null })
      .eq('id', existingUser.id)

    return json({ member: memberResponse(member), invited: false }, 201)
  }

  const { data: member, error: insertError } = await sb
    .from('organization_members')
    .insert({
      organization_id: organizationId,
      invited_email: email,
      role,
      status: 'invited',
    })
    .select('*')
    .single()
  if (insertError || !member) return fail(insertError?.message ?? 'Unable to create invitation.', 500)

  const redirectTo = optionalEnv('APP_URL')
  const { data: invited, error: inviteError } = await sb.auth.admin.inviteUserByEmail(email, {
    ...(redirectTo ? { redirectTo } : {}),
    data: {
      organization_id: organizationId,
      organization_role: role,
      full_name: fullName,
      job_title: jobTitle || null,
    },
  })
  if (inviteError || !invited.user) {
    await sb.from('organization_members').delete().eq('id', member.id)
    return fail(inviteError?.message ?? 'Unable to send invitation.', 502)
  }

  // The auth trigger normally links the pending row synchronously. The
  // fallback keeps the workflow safe if a hosted project delays trigger work.
  const { data: linked, error: linkError } = await sb
    .from('organization_members')
    .update({ user_id: invited.user.id, status: 'active', invited_email: email })
    .eq('id', member.id)
    .is('user_id', null)
    .select('*')
    .maybeSingle()
  if (linkError) return fail(linkError.message, 500)

  await sb.from('profiles').upsert(
    {
      id: invited.user.id,
      full_name: fullName,
      email,
      organization_id: organizationId,
      job_title: jobTitle || null,
      role,
      email_verified: invited.user.email_confirmed_at !== null,
    },
    { onConflict: 'id' },
  )

  return json({ member: memberResponse(linked ?? { ...member, user_id: invited.user.id, status: 'active' }), invited: true }, 201)
})
