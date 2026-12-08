import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

const { slug, name } = AVENTUS.api

test('add a perfume to the wardrobe, re-status it, see it listed, remove it', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto(`/perfume/${slug}`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

  const statuses = page.getByRole('group', { name: `Wardrobe status for ${name}` })
  await expect(page.getByText('add to wardrobe as')).toBeVisible()
  await statuses.getByRole('button', { name: 'owned' }).click()
  await expect(page.getByText('in your wardrobe as')).toBeVisible()
  await expect(statuses.getByRole('button', { name: 'owned' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  const [insert] = backend.writes('rest/wardrobe_items')
  expect(insert?.method).toBe('POST')
  // The DB stamps user_id from the JWT; the client must not send one.
  expect(insert?.body).toEqual({ fragrance_id: AVENTUS.id, status: 'owned' })

  await statuses.getByRole('button', { name: 'sample' }).click()
  await expect(statuses.getByRole('button', { name: 'sample' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const itemId = backend.wardrobe[0]?.id
  const patch = backend.writes('rest/wardrobe_items').at(-1)
  expect(patch?.method).toBe('PATCH')
  expect(patch?.params.get('id')).toBe(`eq.${itemId}`)
  expect(patch?.body).toEqual({ status: 'sample' })

  await page.goto('/wardrobe')
  await expect(page.getByText('1 perfume')).toBeVisible()
  await expect(page.getByRole('link', { name })).toBeVisible()
  const select = page.getByLabel(`Status of ${name}`)
  await expect(select).toHaveValue('sample')
  await expect(page.getByText('not worn yet')).toBeVisible()

  await select.selectOption('decant')
  await expect.poll(() => backend.wardrobe[0]?.status).toBe('decant')
  await expect(select).toHaveValue('decant')

  await page.getByRole('button', { name: `Remove ${name} from wardrobe` }).click()
  await expect(page.getByText('nothing here yet')).toBeVisible()
  const remove = backend.writes('rest/wardrobe_items').at(-1)
  expect(remove?.method).toBe('DELETE')
  expect(remove?.params.get('id')).toBe(`eq.${itemId}`)
  expect(backend.wardrobe).toEqual([])
})
