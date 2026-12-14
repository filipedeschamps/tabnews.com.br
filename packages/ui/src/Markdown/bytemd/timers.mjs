/**
 * Calls `fn` with the last arguments, once `wait` ms have passed without another call.
 */
export function debounce(fn, wait) {
  let timer;

  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/**
 * Calls `fn` right away, and then at most once every `wait` ms. The calls made in between become a single one,
 * at the end of the interval: never later than `wait` ms after the last of them, which `ByteMdEditor.jsx`
 * relies on to know when it can destroy the editor.
 */
export function throttle(fn, wait) {
  let timer;
  let isPending = false;

  function run() {
    isPending = false;
    timer = setTimeout(() => {
      timer = undefined;
      if (isPending) run();
    }, wait);
    fn();
  }

  return () => {
    if (timer === undefined) run();
    else isPending = true;
  };
}
