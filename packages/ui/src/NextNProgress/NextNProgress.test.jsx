import { act, render } from '@testing-library/react';
import NProgress from 'nprogress';

import { NextNProgress } from '.';

const router = vi.hoisted(() => {
  const listeners = {};
  return {
    asPath: '/',
    events: {
      on: (event, handler) => (listeners[event] = handler),
      off: (event, handler) => listeners[event] === handler && delete listeners[event],
      emit: (event, ...args) => listeners[event]?.(...args),
      listeners,
    },
  };
});

vi.mock('next/router', () => ({ default: router }));

beforeEach(() => {
  vi.useFakeTimers();
  router.asPath = '/';
  NProgress.remove();
  NProgress.status = null;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ui', () => {
  describe('NextNProgress', () => {
    it('starts on route change and finishes after "stopDelayMs"', () => {
      render(<NextNProgress stopDelayMs={100} />);

      act(() => router.events.emit('routeChangeStart', '/faq', { shallow: false }));
      expect(NProgress.isStarted()).toBe(true);

      act(() => router.events.emit('routeChangeComplete', '/faq', { shallow: false }));
      expect(NProgress.isStarted()).toBe(true);

      act(() => vi.advanceTimersByTime(100));
      expect(NProgress.status).toBeNull();
    });

    // O `_app` renderiza de novo logo depois do `routeChangeComplete`, e quem usa costuma passar `options` inline.
    it('finishes even when it re-renders with new props before "stopDelayMs"', () => {
      const { rerender } = render(<NextNProgress stopDelayMs={100} options={{ showSpinner: false }} />);

      act(() => router.events.emit('routeChangeStart', '/faq', { shallow: false }));
      act(() => router.events.emit('routeChangeComplete', '/faq', { shallow: false }));
      rerender(<NextNProgress stopDelayMs={100} options={{ showSpinner: false }} />);
      act(() => vi.advanceTimersByTime(100));

      expect(NProgress.status).toBeNull();
    });

    it('also finishes on "routeChangeError"', () => {
      render(<NextNProgress stopDelayMs={0} />);

      act(() => router.events.emit('routeChangeStart', '/faq', { shallow: false }));
      act(() => router.events.emit('routeChangeError', new Error(), '/faq', { shallow: false }));
      act(() => vi.runAllTimers());

      expect(NProgress.status).toBeNull();
    });

    it('does not start when navigating to the current URL', () => {
      router.asPath = '/faq';
      render(<NextNProgress />);

      act(() => router.events.emit('routeChangeStart', '/faq', { shallow: false }));

      expect(NProgress.isStarted()).toBe(false);
    });

    it('does not schedule "done" when the bar was not started', () => {
      const done = vi.spyOn(NProgress, 'done');
      render(<NextNProgress />);

      act(() => router.events.emit('routeChangeComplete', '/faq', { shallow: false }));
      act(() => vi.runAllTimers());

      expect(done).not.toHaveBeenCalled();
      done.mockRestore();
    });

    it('ignores shallow navigations when "showOnShallow" is false', () => {
      render(<NextNProgress showOnShallow={false} />);

      act(() => router.events.emit('routeChangeStart', '/faq?tab=a', { shallow: true }));

      expect(NProgress.isStarted()).toBe(false);
    });

    it('removes the listeners on unmount', () => {
      const { unmount } = render(<NextNProgress />);
      expect(Object.keys(router.events.listeners)).toHaveLength(3);

      unmount();

      expect(Object.keys(router.events.listeners)).toHaveLength(0);
    });

    it('renders the styles with the color and height', () => {
      const { container } = render(<NextNProgress color="#f00" height={5} />);

      const style = container.querySelector('style');
      expect(style.textContent).toContain('background: #f00;');
      expect(style.textContent).toContain('height: 5px;');
    });
  });
});
