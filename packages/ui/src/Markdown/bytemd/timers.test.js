import { debounce, throttle } from './timers.mjs';

describe('ui', () => {
  describe('bytemd timers', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    describe('debounce', () => {
      it('calls the function once, with the last arguments, after the calls stop', () => {
        const fn = vi.fn();
        const debounced = debounce(fn, 300);

        debounced('a');
        vi.advanceTimersByTime(299);
        debounced('b');
        vi.advanceTimersByTime(299);

        expect(fn).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);

        expect(fn).toHaveBeenCalledExactlyOnceWith('b');
      });
    });

    describe('throttle', () => {
      it('calls the function right away, and only once when it is not called again', () => {
        const fn = vi.fn();

        throttle(fn, 1000)();

        expect(fn).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(5000);

        expect(fn).toHaveBeenCalledTimes(1);
      });

      it('joins the calls made during the interval into one at its end', () => {
        const fn = vi.fn();
        const throttled = throttle(fn, 1000);

        throttled();
        throttled();
        vi.advanceTimersByTime(999);
        throttled();

        expect(fn).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1);

        expect(fn).toHaveBeenCalledTimes(2);
      });

      it('keeps the interval after the call at the end of the previous one', () => {
        const fn = vi.fn();
        const throttled = throttle(fn, 1000);

        throttled();
        throttled();
        vi.advanceTimersByTime(1000);
        throttled();

        expect(fn).toHaveBeenCalledTimes(2);

        vi.advanceTimersByTime(1000);

        expect(fn).toHaveBeenCalledTimes(3);
      });

      it('calls the function right away again once an interval has passed without calls', () => {
        const fn = vi.fn();
        const throttled = throttle(fn, 1000);

        throttled();
        vi.advanceTimersByTime(1000);
        throttled();

        expect(fn).toHaveBeenCalledTimes(2);
      });
    });
  });
});
