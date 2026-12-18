import { describe, expect, it } from 'vitest'
import { errorText } from '@/components/error-detail'
import { ApiError } from '@/lib/api'

describe('errorText', () => {
  it('says the server failed instead of showing a status code', () => {
    expect(errorText(new ApiError('HTTP 500', 500))).toBe('the server had a problem.')
  })

  it('points at the connection when the request never arrived', () => {
    expect(errorText(new TypeError('Failed to fetch'))).toContain('check your connection')
  })

  it('keeps a client error message the API wrote for people', () => {
    expect(errorText(new ApiError('unknown family', 400))).toBe('unknown family.')
  })
})
