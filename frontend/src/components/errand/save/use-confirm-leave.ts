'use client';

import { appPathOf } from '@utils/app-url';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** A link target, or a history entry for back/forward. */
type Leaving = { url: string } | { historyKey: string };

/** The in-app path, relative to the basePath, a plain click would navigate to in this tab, if any. */
const linkTarget = (event: MouseEvent): string | undefined => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download')) return undefined;
  if (link.target && link.target !== '_self') return undefined;
  const url = new URL(link.href);
  const here = window.location;
  if (url.origin !== here.origin || (url.pathname === here.pathname && url.search === here.search)) return undefined;
  const path = appPathOf(url.pathname);
  return path === undefined ? undefined : `${path}${url.search}${url.hash}`;
};

/** Typed as optional: not every browser has it, whatever lib.dom says. */
const navigationApi = () => (window as Partial<Pick<Window, 'navigation'>>).navigation;

/**
 * While `active`, holds back in-app link clicks and back/forward until the handler confirms. Links are caught on click
 * because Next renders the new page before its `navigate` event fires. Not caught: `router.push` from code, and
 * back/forward where the browser lacks the Navigation API or won't let the page cancel.
 */
export const useConfirmLeave = (active: boolean) => {
  const router = useRouter();
  const [leaving, setLeaving] = useState<Leaving>();
  // Lets the confirmed navigation through.
  const confirmed = useRef(false);

  useEffect(() => {
    if (!active) return;
    const holdBackLink = (event: MouseEvent) => {
      const url = linkTarget(event);
      if (!url) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaving({ url });
    };
    // Capture phase on document runs before React's root listener.
    document.addEventListener('click', holdBackLink, true);
    return () => {
      document.removeEventListener('click', holdBackLink, true);
    };
  }, [active]);

  useEffect(() => {
    const navigation = navigationApi();
    if (!active || !navigation) return;
    const holdBackHistory = (event: NavigateEvent) => {
      if (confirmed.current || event.navigationType !== 'traverse' || !event.cancelable) return;
      event.preventDefault();
      setLeaving({ historyKey: event.destination.key });
    };
    navigation.addEventListener('navigate', holdBackHistory);
    return () => {
      navigation.removeEventListener('navigate', holdBackHistory);
    };
  }, [active]);

  return {
    leaving: leaving !== undefined,
    stay: () => {
      setLeaving(undefined);
    },
    leave: () => {
      confirmed.current = true;
      setLeaving(undefined);
      if (!leaving) return;
      if ('url' in leaving) router.push(leaving.url);
      else {
        void navigationApi()
          ?.traverseTo(leaving.historyKey)
          .finished?.catch(() => undefined);
      }
    },
  };
};
