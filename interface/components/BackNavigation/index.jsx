import { useRouter } from 'next/router';
import { createContext, useCallback, useContext, useEffect, useRef } from 'react';

const BackNavigationContext = createContext(null);

export function BackNavigationProvider({ children }) {
  const router = useRouter();
  const history = useRef([]);

  useEffect(() => {
    history.current = [router.asPath];
  }, []);

  useEffect(() => {
    function handleRouteChange(url) {
      const previousIndex = history.current.lastIndexOf(url);

      if (previousIndex >= 0) {
        history.current = history.current.slice(0, previousIndex + 1);
      } else {
        history.current.push(url);
      }
    }

    router.events.on('routeChangeComplete', handleRouteChange);

    return () => router.events.off('routeChangeComplete', handleRouteChange);
  }, [router.events]);

  const goBack = useCallback(() => {
    const previousPath = history.current.at(-2);

    if (previousPath) {
      router.push(previousPath);
    } else {
      router.push('/');
    }
  }, [router]);

  return <BackNavigationContext.Provider value={goBack}>{children}</BackNavigationContext.Provider>;
}

export function useBackNavigation() {
  return useContext(BackNavigationContext);
}
