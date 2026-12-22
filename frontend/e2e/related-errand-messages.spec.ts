import type { Page } from '@playwright/test';

import { sampleHandover, sampleHandoverConversation } from './fixtures/sample-data';
import { expect, test } from './fixtures/test';

// Writing to the handlers of an errand handed over to: the conversation is read, answered and started through the
// backend as SupportManagement holds it, one per relation.

const internalListOf = (page: Page) => page.getByRole('list', { name: 'Internt' });

const openMessages = async (page: Page, errandNumber: string) => {
  await page.goto(`/arende/${errandNumber}`);
  await page.getByRole('tab', { name: /Meddelande/ }).click();
};

test.describe('messages with a related errand', () => {
  test('a conversation held for the handover is listed under Internt, and a reply goes into it', async ({
    page,
    backend,
  }) => {
    backend.relations = [sampleHandover()];
    backend.conversations = [sampleHandoverConversation()];
    await openMessages(page, backend.errand.errandNumber);

    const thread = internalListOf(page).getByRole('button');
    await expect(thread).toContainText('KC-2020-000001 – Nytt ärende');
    await expect(thread).toContainText('Kollega Kollegasson');
    await thread.click();

    const panel = page.getByRole('dialog', { name: /KC-2020-000001/ });
    await panel.getByRole('textbox', { name: 'Svara' }).fill('Tack för beskedet');
    await panel.getByRole('button', { name: 'Skicka' }).click();

    await expect(panel).toContainText('Tack för beskedet');
    expect(backend.conversations).toHaveLength(1);
    expect(backend.conversations[0]?.messages.at(-1)?.content).toBe('<p>Tack för beskedet</p>');
    expect(backend.unhandled).toEqual([]);
  });

  test('a new message to the related errand starts its conversation, named as Draken names it', async ({
    page,
    backend,
  }) => {
    backend.relations = [sampleHandover()];
    await openMessages(page, backend.errand.errandNumber);

    await page.getByRole('button', { name: 'Nytt meddelande' }).click();
    await page.getByRole('menuitem', { name: 'Till ett kopplat ärende' }).click();
    const dialog = page.getByRole('dialog', { name: /Nytt meddelande/ });
    await expect(dialog.getByRole('combobox', { name: 'Kopplat ärende' })).toContainText(
      'KC-2020-000001 – Nytt ärende'
    );
    await dialog.getByRole('textbox', { name: 'Meddelande' }).fill('Hur går det?');
    await dialog.getByRole('button', { name: 'Skicka' }).click();

    await expect(dialog).toBeHidden();
    await expect(internalListOf(page).getByRole('button')).toContainText('Hur går det?');
    expect(backend.conversations).toEqual([
      expect.objectContaining({
        type: 'INTERNAL',
        topic: `${backend.errand.errandNumber} - KC-2020-000001`,
        relationIds: [sampleHandover().id],
      }),
    ]);
    expect(backend.unhandled).toEqual([]);
  });
});
