import { useErrandStore } from '@stores/index';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Link from 'next/link';
import { useController } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import LeaveErrandGuard from './leave-errand-guard.component';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const followed = vi.fn((event: { preventDefault: () => void }) => {
  event.preventDefault();
});

const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  return <input aria-label="description" {...field} />;
};

const renderGuard = () =>
  render(
    <ErrandForm errand={{ description: 'saved' }}>
      <LeaveErrandGuard />
      <Description />
      <Link href="/arenden" onClick={followed}>
        Ärenden
      </Link>
    </ErrandForm>
  );

const change = () => {
  fireEvent.change(screen.getByLabelText('description'), { target: { value: 'changed' } });
};

/** A stand-in for the browser's Navigation API, which jsdom does not have. */
const fakeNavigation = () => {
  const navigation = Object.assign(new EventTarget(), {
    traverseTo: vi.fn(() => ({ finished: Promise.resolve() })),
  });
  Object.defineProperty(window, 'navigation', { value: navigation, configurable: true });
  return navigation;
};

/** The browser going back to the history entry `key`; says whether the page cancelled it. */
const goBack = (navigation: EventTarget, { key = 'earlier', cancelable = true } = {}) => {
  const event = Object.assign(new Event('navigate', { cancelable }), {
    navigationType: 'traverse',
    destination: { key },
  });
  act(() => {
    navigation.dispatchEvent(event);
  });
  return event.defaultPrevented;
};

const unload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

describe('LeaveErrandGuard', () => {
  beforeEach(() => {
    push.mockReset();
    followed.mockClear();
    useErrandStore.getState().reset();
  });

  it('lets the handler leave freely when nothing is changed', () => {
    renderGuard();

    fireEvent.click(screen.getByRole('link', { name: 'Ärenden' }));

    expect(followed).toHaveBeenCalled();
    expect(unload().defaultPrevented).toBe(false);
  });

  it('asks before following a link that would lose a change, and stays if told to', () => {
    renderGuard();
    change();

    fireEvent.click(screen.getByRole('link', { name: 'Ärenden' }));
    expect(followed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:leave_errand.stay' }));

    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByText('supporterrand:leave_errand.question')).not.toBeInTheDocument();
  });

  it('leaves for the link once the handler confirms', () => {
    renderGuard();
    change();

    fireEvent.click(screen.getByRole('link', { name: 'Ärenden' }));
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:leave_errand.leave' }));

    expect(push).toHaveBeenCalledWith('/arenden');
  });

  it('leaves for the link relative to the basePath, which the router adds itself', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    try {
      render(
        <ErrandForm errand={{ description: 'saved' }}>
          <LeaveErrandGuard />
          <Description />
          <Link href="/NOT/arenden">Ärenden med basePath</Link>
        </ErrandForm>
      );
      change();

      fireEvent.click(screen.getByRole('link', { name: 'Ärenden med basePath' }));
      fireEvent.click(screen.getByRole('button', { name: 'supporterrand:leave_errand.leave' }));

      expect(push).toHaveBeenCalledWith('/arenden');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('asks before the page is left while anything is unsaved', () => {
    renderGuard();
    change();

    expect(unload().defaultPrevented).toBe(true);
  });

  describe('going back', () => {
    afterEach(() => {
      Reflect.deleteProperty(window, 'navigation');
    });

    it('lets the handler go back freely when nothing is changed', () => {
      const navigation = fakeNavigation();
      renderGuard();

      expect(goBack(navigation)).toBe(false);
    });

    it('asks before going back with a change, and goes back once the handler confirms', () => {
      const navigation = fakeNavigation();
      renderGuard();
      change();

      expect(goBack(navigation)).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'supporterrand:leave_errand.leave' }));

      expect(navigation.traverseTo).toHaveBeenCalledWith('earlier');
      expect(goBack(navigation)).toBe(false);
    });

    it('stays when the handler says so', () => {
      const navigation = fakeNavigation();
      renderGuard();
      change();

      goBack(navigation);
      fireEvent.click(screen.getByRole('button', { name: 'supporterrand:leave_errand.stay' }));

      expect(navigation.traverseTo).not.toHaveBeenCalled();
      expect(screen.queryByText('supporterrand:leave_errand.question')).not.toBeInTheDocument();
    });

    it('lets a back the browser will not let the page cancel go through', () => {
      const navigation = fakeNavigation();
      renderGuard();
      change();

      expect(goBack(navigation, { cancelable: false })).toBe(false);
      expect(screen.queryByText('supporterrand:leave_errand.question')).not.toBeInTheDocument();
    });
  });
});
