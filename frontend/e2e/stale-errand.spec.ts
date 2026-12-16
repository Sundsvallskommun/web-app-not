import { expect, test } from './fixtures/test';

// Two handlers on one errand: a save based on an old version must be refused, not overwrite the other's change, and
// the handler must be able to reload and redo their change on what is there now.
test.describe('an errand someone else has changed', () => {
  test('refuses the stale save, reloads the errand, then saves on the new version', async ({ page, backend }) => {
    await page.goto(`/arende/${backend.errand.errandNumber}`);
    const description = page.locator('.errand-description-editor .ql-editor');
    await expect(description).toHaveText('Ursprunglig beskrivning');

    // A colleague saves while the errand is open here.
    backend.errand = { ...backend.errand, description: '<p>Kollegans beskrivning</p>', version: 2 };

    const staleSave = page.waitForRequest((request) => request.method() === 'PATCH');
    await description.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' och min ändring');
    expect((await staleSave).headers()['if-match']).toBe('"1"');

    const staleDialog = page.getByRole('dialog', { name: 'Ärendet har ändrats' });
    await expect(staleDialog).toBeVisible();
    // The refused change must not have reached the backend.
    expect(backend.errand.description).toBe('<p>Kollegans beskrivning</p>');

    await staleDialog.getByRole('button', { name: 'Ladda om ärendet' }).click();
    await expect(staleDialog).toBeHidden();
    await expect(description).toHaveText('Kollegans beskrivning');

    const redoneSave = page.waitForResponse((response) => response.request().method() === 'PATCH');
    await description.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' och min ändring');
    const saved = await redoneSave;
    expect(saved.request().headers()['if-match']).toBe('"2"');
    expect(saved.status()).toBe(200);

    expect(backend.errand.description).toContain('Kollegans beskrivning och min ändring');
    expect(backend.errand.version).toBe(3);
    expect(backend.unhandled).toEqual([]);
  });
});
