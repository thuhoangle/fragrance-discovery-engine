import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

const { slug, name } = AVENTUS.api

test('log a wear, repeat it from the prefill, edit it, delete it', async ({ page, backend }) => {
  backend.seedWardrobe(AVENTUS, 'owned')
  await backend.signIn(page)
  await page.goto(`/perfume/${slug}`)

  const panel = page.getByRole('region', { name: `Wear log for ${name}` })
  const chip = (label: string) => panel.getByRole('button', { name: label, exact: true })
  const sprays = panel.locator('output')
  const history = panel.getByRole('listitem')
  await expect(panel.getByText('no wears logged yet.')).toBeVisible()

  await chip('log a wear →').click()
  await chip('work').click()
  for (let i = 0; i < 3; i += 1) await chip('one spray more').click()
  await expect(sprays).toHaveText('3')
  await chip('save wear').click()
  await expect(panel.getByText('worn 1 time', { exact: true })).toBeVisible()
  await expect(history).toHaveCount(1)
  await expect(history.first()).toContainText('work')
  await expect(history.first()).toContainText('3 sprays')

  const [insert] = backend.writes('rest/wear_logs')
  expect(insert?.method).toBe('POST')
  expect(insert?.body).toMatchObject({ fragrance_id: AVENTUS.id, occasion: 'work', sprays: 3 })
  expect(insert?.body).not.toHaveProperty('user_id')

  // A repeat wear opens with the last log's occasion and sprays.
  await chip('log a wear →').click()
  await expect(chip('work')).toHaveAttribute('aria-pressed', 'true')
  await expect(sprays).toHaveText('3')
  await chip('save wear').click()
  await expect(panel.getByText('worn 2 times', { exact: true })).toBeVisible()
  await expect(history).toHaveCount(2)

  await history.first().getByRole('button', { name: 'edit', exact: true }).click()
  await chip('date').click()
  await chip('save changes').click()
  await expect(chip('save changes')).toBeHidden()
  await expect(history.first()).toContainText('date')
  await expect(history.nth(1)).toContainText('work')

  const update = backend.writes('rest/wear_logs').at(-1)
  const editedId = update?.params.get('id')?.replace(/^eq\./, '')
  expect(update?.method).toBe('PATCH')
  expect(update?.params.get('select')).toBe('id')
  expect(update?.body).toMatchObject({ occasion: 'date', sprays: 3 })
  expect(backend.wearLogs.find((log) => log.id === editedId)?.occasion).toBe('date')

  await history.first().getByRole('button', { name: 'delete', exact: true }).click()
  await history.first().getByRole('button', { name: 'confirm delete' }).click()
  await expect(panel.getByText('worn 1 time', { exact: true })).toBeVisible()
  await expect(history).toHaveCount(1)
  const remove = backend.writes('rest/wear_logs').at(-1)
  expect(remove?.method).toBe('DELETE')
  expect(remove?.params.get('id')).toBe(`eq.${editedId}`)

  await page.goto('/wardrobe')
  await expect(page.getByText(/^worn 1× · last /)).toBeVisible()
})

test('a long wear log shows the recent five and opens the rest on request', async ({
  page,
  backend,
}) => {
  for (let i = 0; i < 7; i++) backend.seedWear(AVENTUS, 'winter', null)
  await backend.signIn(page)
  await page.goto(`/perfume/${slug}`)

  const panel = page.getByRole('region', { name: `Wear log for ${name}` })
  await expect(panel.getByText('worn 7 times', { exact: true })).toBeVisible()
  await expect(panel.getByRole('listitem')).toHaveCount(5)
  await panel.getByRole('button', { name: 'see all 7 wears →' }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(7)
})
