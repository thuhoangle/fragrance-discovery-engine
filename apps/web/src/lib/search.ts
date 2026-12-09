import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getJson, isUnauthorized, type PerfumeSummaryApi } from '@/lib/api'

export const SUGGEST_LIMIT = 8
export const PAGE_LIMIT = 50
export const SEARCH_DEBOUNCE_MS = 150
/** the API's cap on `q` */
export const MAX_QUERY_LENGTH = 100

export interface NameSearchApi {
  results: (PerfumeSummaryApi & { score: number })[]
  /** every match above the floor, before the limit */
  total: number
  confident: boolean
}

export interface NameSearchInput {
  q: string
  family?: string
  limit: number
}

/** `/search/names?…` for a request, or null when there is nothing to ask. */
export function nameSearchPath({ q, family, limit }: NameSearchInput): string | null {
  const text = q.trim()
  if (text === '' && !family) return null
  const params = new URLSearchParams()
  if (text !== '') params.set('q', text)
  if (family) params.set('family', family)
  params.set('limit', String(limit))
  return `/search/names?${params.toString()}`
}

export function useNameSearch(input: NameSearchInput, userId: string | null) {
  const path = nameSearchPath(input)
  return useQuery({
    queryKey: ['name-search', userId, path],
    queryFn: () => getJson<NameSearchApi>(path ?? ''),
    enabled: path !== null && userId !== null,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
    // Typing keeps the last suggestions on screen until the next ones land.
    placeholderData: keepPreviousData,
  })
}

/** `value`, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

/** The next highlighted row for an arrow key, wrapping at both ends; -1 means none. */
export function moveHighlight(current: number, count: number, key: 'ArrowDown' | 'ArrowUp'): number {
  if (count === 0) return -1
  if (key === 'ArrowDown') return current >= count - 1 ? 0 : current + 1
  return current <= 0 ? count - 1 : current - 1
}
