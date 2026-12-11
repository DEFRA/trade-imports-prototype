const { test, expect } = require('@playwright/test')

test.describe('the published prototype', () => {
  test('asks for the password before showing any page', async ({ page }) => {
    await page.goto('/trade-imports-example/start')

    await expect(page).toHaveURL(/\/manage-prototype\/password/)
    await expect(page.getByLabel('Password')).toBeVisible()
  })

  test('refuses a wrong password', async ({ page }) => {
    await page.goto('/trade-imports-example/start')
    await page.getByLabel('Password').fill('not-the-password')
    await page.getByRole('button', { name: 'Continue' }).click()

    await expect(page).toHaveURL(/\/manage-prototype\/password/)
  })

  test('shows the page once the password is given', async ({ page }) => {
    await page.goto('/trade-imports-example/start')
    await page.getByLabel('Password').fill(process.env.PROTOTYPE_TEST_PASSWORD)
    await page.getByRole('button', { name: 'Continue' }).click()

    await expect(page).toHaveURL(/\/trade-imports-example\/start/)
  })
})
