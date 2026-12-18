import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('cn', () => {
  it('keeps a type-scale size next to a text color', () => {
    expect(cn('text-caption', 'text-ink')).toBe('text-caption text-ink')
    expect(cn('text-micro text-muted-foreground')).toBe('text-micro text-muted-foreground')
  })

  it('still lets a later size replace an earlier one', () => {
    expect(cn('text-caption', 'text-label')).toBe('text-label')
  })
})
