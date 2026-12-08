import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

const { slug, name } = AVENTUS.api

test('rate a perfume, change the verdict, clear it', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto(`/perfume/${slug}`)

  const verdicts = page.getByRole('radiogroup', { name: `Rate ${name}` })
  const verdict = (label: string) => verdicts.getByRole('radio', { name: label, exact: true })
  await verdict('LOVE').click()
  await expect(verdict('LOVE')).toHaveAttribute('aria-checked', 'true')
  const [upsert] = backend.writes('rest/ratings')
  expect(upsert?.method).toBe('POST')
  expect(upsert?.params.get('on_conflict')).toBe('user_id,fragrance_id')
  expect(upsert?.prefer).toContain('resolution=merge-duplicates')
  expect(upsert?.body).toEqual({ fragrance_id: AVENTUS.id, score: 2 })

  await verdict('LIKE').click()
  await expect(verdict('LIKE')).toHaveAttribute('aria-checked', 'true')
  expect(backend.ratings).toMatchObject([{ fragrance_id: AVENTUS.id, score: 1 }])

  await page.getByRole('button', { name: 'clear', exact: true }).click()
  await expect(page.getByText('give your verdict')).toBeVisible()
  const clear = backend.writes('rest/ratings').at(-1)
  expect(clear?.method).toBe('DELETE')
  expect(clear?.params.get('fragrance_id')).toBe(`eq.${AVENTUS.id}`)
  expect(backend.ratings).toEqual([])
})
