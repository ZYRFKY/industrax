import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2'

export function getEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing required Edge Function secret: ${name}`)
  return value
}

export function optionalEnv(name: string): string | null {
  const value = Deno.env.get(name)?.trim()
  return value || null
}

export function adminClient(): SupabaseClient {
  return createClient(getEnv('SUPABASE_URL'), getEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export function userClient(request: Request): SupabaseClient {
  const authorization = request.headers.get('Authorization') ?? ''
  return createClient(getEnv('SUPABASE_URL'), getEnv('SUPABASE_ANON_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  })
}

export async function requireUser(request: Request): Promise<{ client: SupabaseClient; user: User }> {
  const client = userClient(request)
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) throw new Error('Authentication required.')
  return { client, user: data.user }
}

export async function membership(
  client: SupabaseClient,
  organizationId: string,
  userId: string,
) {
  const { data, error } = await client
    .from('organization_members')
    .select('role,status')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function organizationRole(
  client: SupabaseClient,
  organizationId: string,
  userId: string,
): Promise<string | null> {
  const member = await membership(client, organizationId, userId)
  if (member?.role) return member.role

  // SUPER_ADMIN is platform-scoped rather than organization-scoped. The
  // profile query is allowed by the self-profile RLS policy.
  const { data, error } = await client.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : null
}

export async function requireOrgRole(
  client: SupabaseClient,
  organizationId: string,
  userId: string,
  allowedRoles: string[],
): Promise<string> {
  const role = await organizationRole(client, organizationId, userId)
  if (!role || !allowedRoles.includes(role)) {
    throw new Error('You are not authorized for this organization.')
  }
  return role
}

export async function profileForUser(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from('profiles')
    .select('id,full_name,email,organization_id,role')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export function isAdminRole(role: string | undefined): boolean {
  return role === 'ORG_ADMIN' || role === 'SUPER_ADMIN'
}

export function isOperatorRole(role: string | undefined): boolean {
  return isAdminRole(role) || role === 'OPERATOR'
}

export function hasInternalSecret(request: Request, name: string): boolean {
  const expected = Deno.env.get(name)?.trim() || Deno.env.get('INGEST_SHARED_SECRET')?.trim()
  const supplied = request.headers.get('x-internal-secret') ?? request.headers.get('x-ingest-secret')
  return Boolean(expected && supplied && supplied === expected)
}
