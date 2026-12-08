/**
 * The signed-in user's wardrobe, read and written straight from the browser
 * through supabase-js. RLS on `wardrobe_items` limits every query to the
 * caller's own rows and the DB stamps `user_id`, so the client never sends it.
 */
import type { Database } from '@db/database'
import { FAMILIES, type PigmentFamily } from '@fde/domain'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/lib/auth'
import { listStatus } from '@/lib/perfume-list'
import { supabase } from '@/lib/supabase'

export type WardrobeStatus = Database['public']['Enums']['wardrobe_status']

/** Every `wardrobe_status` value, in display order. */
export const WARDROBE_STATUSES = [
  'owned',
  'sample',
  'decant',
  'tried',
  'wishlist',
  'sold',
] as const satisfies readonly WardrobeStatus[]

export interface WardrobeRow {
  id: string
  status: WardrobeStatus
  created_at: string
  fragrances: {
    slug: string
    name: string
    brands: { name: string } | null
    families: { name: string } | null
  } | null
}

export interface WardrobeItem {
  id: string
  status: WardrobeStatus
  slug: string
  name: string
  brand: string
  family: PigmentFamily | null
}

const WARDROBE_SELECT = 'id,status,created_at,fragrances(slug,name,brands(name),families(name))'
const UNIQUE_VIOLATION = '23505'

const PIGMENT_BY_LABEL = new Map<string, PigmentFamily>(FAMILIES.map((f) => [f.label, f.id]))

/** `families.name` holds the display label ("Fresh & Green"), not the pigment id. */
export function pigmentFromLabel(label: string | null | undefined): PigmentFamily | null {
  return (label && PIGMENT_BY_LABEL.get(label)) || null
}

export function toWardrobeItems(rows: WardrobeRow[]): WardrobeItem[] {
  return rows.flatMap((row) => {
    const perfume = row.fragrances
    if (!perfume) return []
    return [
      {
        id: row.id,
        status: row.status,
        slug: perfume.slug,
        name: perfume.name,
        brand: perfume.brands?.name ?? '',
        family: pigmentFromLabel(perfume.families?.name),
      },
    ]
  })
}

function client() {
  if (!supabase) {
    throw new Error('Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')
  }
  return supabase
}

async function fetchWardrobe(): Promise<WardrobeItem[]> {
  const { data, error } = await client()
    .from('wardrobe_items')
    .select(WARDROBE_SELECT)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`loading wardrobe failed: ${error.message}`)
  return toWardrobeItems(data)
}

async function addToWardrobe(input: { slug: string; status: WardrobeStatus }): Promise<void> {
  const db = client()
  const { data: perfume, error: lookupError } = await db
    .from('fragrances')
    .select('id')
    .eq('slug', input.slug)
    .maybeSingle()
  if (lookupError) throw new Error(`finding ${input.slug} failed: ${lookupError.message}`)
  if (!perfume) throw new Error(`no perfume with slug ${input.slug}`)
  const { error } = await db
    .from('wardrobe_items')
    .insert({ fragrance_id: perfume.id, status: input.status })
  // Already in the wardrobe (e.g. a second tab added it): the refetch shows that row.
  if (error && error.code !== UNIQUE_VIOLATION) {
    throw new Error(`adding ${input.slug} to wardrobe failed: ${error.message}`)
  }
}

async function setWardrobeStatus(input: { id: string; status: WardrobeStatus }): Promise<void> {
  const { error } = await client()
    .from('wardrobe_items')
    .update({ status: input.status })
    .eq('id', input.id)
  if (error) throw new Error(`changing wardrobe status failed: ${error.message}`)
}

async function removeFromWardrobe(id: string): Promise<void> {
  const { error } = await client().from('wardrobe_items').delete().eq('id', id)
  if (error) throw new Error(`removing from wardrobe failed: ${error.message}`)
}

const WARDROBE_KEY = ['wardrobe'] as const

/** The user's wardrobe, newest first. The user id is in the key so switching accounts refetches. */
export function useWardrobe() {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: [...WARDROBE_KEY, userId],
    queryFn: fetchWardrobe,
    enabled: userId !== null,
    retry: false,
  })
  const items = query.data ?? []
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: query.isPending,
    isError: query.isError,
    count: items.length,
  })
  return { status, items, error: query.error }
}

/** Add, re-status and remove share one pending flag and refresh the list when they settle. */
export function useWardrobeMutations() {
  const queryClient = useQueryClient()
  const onSettled = () => queryClient.invalidateQueries({ queryKey: WARDROBE_KEY })
  const add = useMutation({ mutationFn: addToWardrobe, onSettled })
  const setStatus = useMutation({ mutationFn: setWardrobeStatus, onSettled })
  const remove = useMutation({ mutationFn: removeFromWardrobe, onSettled })
  const mutations = [add, setStatus, remove]
  // Clear the other mutations so `error` always belongs to the latest action.
  const resetAll = () => mutations.forEach((m) => m.reset())
  return {
    add: (input: { slug: string; status: WardrobeStatus }) => {
      resetAll()
      add.mutate(input)
    },
    setStatus: (input: { id: string; status: WardrobeStatus }) => {
      resetAll()
      setStatus.mutate(input)
    },
    remove: (id: string) => {
      resetAll()
      remove.mutate(id)
    },
    pending: mutations.some((m) => m.isPending),
    error: mutations.find((m) => m.isError)?.error ?? null,
  }
}
