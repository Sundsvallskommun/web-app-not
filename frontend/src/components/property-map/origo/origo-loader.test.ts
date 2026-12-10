import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadSprite, remToPx } from './origo-loader';

describe('remToPx', () => {
  it('converts rem values to px for a 16px root', () => {
    expect(remToPx('.a { padding: 0.5rem 1rem; width: calc(1.5rem + 2px); margin: -.25rem; }')).toBe(
      '.a { padding: 8px 16px; width: calc(24px + 2px); margin: -4px; }'
    );
  });

  it('leaves other units and words containing "rem" alone', () => {
    expect(remToPx('.remove { width: 2em; height: 10px; } .x-1remainder {}')).toBe(
      '.remove { width: 2em; height: 10px; } .x-1remainder {}'
    );
  });
});

describe('loadSprite', () => {
  const url = 'https://example.test/icons.svg';
  const sprite = '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="test-icon" viewBox="0 0 24 24"></symbol></svg>';

  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('adds the sprite to the document once, however many maps ask for it', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(sprite)));
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([loadSprite(url), loadSprite(url)]);
    await loadSprite(url);

    expect(document.querySelectorAll(`[data-sprite="${url}"]`)).toHaveLength(1);
    expect(document.querySelectorAll('#test-icon')).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2); // the two concurrent calls; the later one finds it in place
  });

  it('only warns when the sprite cannot be loaded, and tries again next time', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('', { status: 404 })))
    );

    await expect(loadSprite(url)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
    expect(document.querySelector(`[data-sprite="${url}"]`)).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(sprite)))
    );
    await loadSprite(url);
    expect(document.querySelector('#test-icon')).not.toBeNull();
  });
});
