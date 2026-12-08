import { createFileRoute } from '@tanstack/react-router'

export interface CompareSearch {
  a?: string
  b?: string
}

const slugParam = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)

// The screen lives in compare.lazy.tsx; search validation stays here so links type-check.
export const Route = createFileRoute('/compare')({
  validateSearch: (search: Record<string, unknown>): CompareSearch => ({
    a: slugParam(search['a']),
    b: slugParam(search['b']),
  }),
})
