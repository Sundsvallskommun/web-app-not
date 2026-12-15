import type { Page } from '@playwright/test';

import { expect, test } from './fixtures/test';

// Leaving an errand with changes not yet saved asks first: a link in the app or going back opens our dialog, closing
// or reloading the page makes the browser ask. Unit tests fake the browser for this; here the browser is real.

const descriptionOf = (page: Page) => page.locator('.errand-description-editor .ql-editor');
const leaveDialogOf = (page: Page) => page.getByRole('dialog', { name: 'Lämna ärendet?' });
const homeLinkOf = (page: Page) => page.getByRole('link', { name: /Gå till startsidan/ });

/**
 * The browser's Back. Not `page.goBack()`: it waits for the navigation to commit, which the guard holds back.
 */
const goBack = (page: Page) =>
  page.evaluate(() => {
    history.back();
  });

const typeDescription = async (page: Page, text: string) => {
  await descriptionOf(page).click();
  await page.keyboard.press('End');
  await page.keyboard.type(text);
};

test.describe('leaving an errand with unsaved changes', () => {
  // A new errand is not saved until it is registered, so its changes stay unsaved.
  test('a new errand asks before following a link, and stays or leaves as the handler chooses', async ({
    page,
    backend,
  }) => {
    await page.goto('/registrera');
    await typeDescription(page, 'Skräp vid stationen');

    await homeLinkOf(page).click();
    await expect(leaveDialogOf(page)).toBeVisible();
    await leaveDialogOf(page).getByRole('button', { name: 'Stanna kvar' }).click();
    await expect(leaveDialogOf(page)).toBeHidden();
    await expect(page).toHaveURL(/\/registrera$/);
    await expect(descriptionOf(page)).toHaveText('Skräp vid stationen');

    await homeLinkOf(page).click();
    await leaveDialogOf(page).getByRole('button', { name: 'Lämna ärendet', exact: true }).click();
    await expect(page).toHaveURL(/\/oversikt$/);
    expect(backend.unhandled).toEqual([]);
  });

  test('the browser asks before a page with unsaved changes is closed', async ({ page, backend }) => {
    await page.goto('/registrera');
    await typeDescription(page, 'Skräp vid stationen');

    const beforeUnload = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await beforeUnload;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();

    expect(page.isClosed()).toBe(false);
    await expect(descriptionOf(page)).toHaveText('Skräp vid stationen');
    expect(backend.unhandled).toEqual([]);
  });

  // A stored errand autosaves once typing rests for a second. The page's clock is paused, so the change is still resting
  // when the handler goes back; leaving anyway must send it rather than drop it.
  test('an errand opened from the list asks before going back, and leaving sends the resting change', async ({
    page,
    backend,
  }) => {
    await page.clock.install();
    await page.goto('/arenden');
    await page.getByRole('link', { name: `Öppna ärende ${backend.errand.errandNumber}` }).click();
    await expect(descriptionOf(page)).toHaveText('Ursprunglig beskrivning');
    // From here no timer fires, so autosave's second of rest never passes.
    await page.clock.pauseAt(await page.evaluate(() => Date.now()));
    await typeDescription(page, ' och min ändring');

    await goBack(page);
    await expect(leaveDialogOf(page)).toBeVisible();
    await leaveDialogOf(page).getByRole('button', { name: 'Stanna kvar' }).click();
    await expect(page).toHaveURL(new RegExp(`/arende/${backend.errand.errandNumber}$`));

    const save = page.waitForRequest((request) => request.method() === 'PATCH');
    await goBack(page);
    await expect(leaveDialogOf(page)).toBeVisible();
    // Nothing is saved yet, so the save that follows is the one leaving sends.
    expect(backend.errand.version).toBe(1);
    await leaveDialogOf(page).getByRole('button', { name: 'Lämna ärendet', exact: true }).click();
    await expect(page).toHaveURL(/\/arenden/);
    await save;
    await expect.poll(() => backend.errand.description).toContain('Ursprunglig beskrivning och min ändring');
    expect(backend.unhandled).toEqual([]);
  });
});
