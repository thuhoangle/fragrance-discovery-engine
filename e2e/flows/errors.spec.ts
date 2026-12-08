import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

test('a failing wardrobe read shows the error state, not a blank screen', async ({
  page,
  backend,
}) => {
  backend.seedWardrobe(AVENTUS, 'owned')
  backend.fail('GET', 'rest/wardrobe_items')
  await backend.signIn(page)
  await page.goto('/wardrobe')

  const alert = page.getByRole('alert')
  await expect(alert).toContainText('wardrobe unavailable')
  await expect(alert).toContainText('loading wardrobe failed: e2e: injected failure')
  await expect(page.getByRole('heading', { level: 1, name: 'Wardrobe' })).toBeVisible()
})

test('a failing wear-log save keeps the form open with its answers', async ({ page, backend }) => {
  backend.fail('POST', 'rest/wear_logs')
  await backend.signIn(page)
  await page.goto(`/perfume/${AVENTUS.api.slug}`)

  const panel = page.getByRole('region', { name: `Wear log for ${AVENTUS.api.name}` })
  await panel.getByRole('button', { name: 'log a wear →' }).click()
  await panel.getByRole('button', { name: 'evening', exact: true }).click()
  await panel.getByRole('button', { name: 'save wear' }).click()

  await expect(panel.getByRole('alert')).toContainText('logging the wear failed')
  await expect(panel.getByRole('button', { name: 'evening', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(panel.getByText('no wears logged yet.')).toBeHidden()
  expect(backend.wearLogs).toEqual([])
})
