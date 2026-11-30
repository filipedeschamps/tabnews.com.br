import { GoToTopButton } from '@tabnews/ui';
import { useRouter } from 'next/router';

import { Button, Footer, Header } from '@/TabNewsUI';
import { ChevronLeftIcon } from '@/TabNewsUI/icons';
import { Head, useBackNavigation } from 'interface';

import classes from './index.module.css';

const containerMaxWidth = {
  small: '544px',
  medium: '768px',
  large: '1012px',
  xlarge: '1280px',
};

export default function DefaultLayout({ children, containerWidth = 'large', metadata }) {
  const router = useRouter();
  const goBack = useBackNavigation();
  const maxWidth = containerMaxWidth[containerWidth] ?? containerWidth;

  return (
    <div className={classes.Wrapper}>
      {metadata && <Head metadata={metadata} />}
      <Header />
      <main className={classes.Main} style={{ maxWidth }}>
        {router.pathname !== '/' && (
          <div className={classes.BackNavigation}>
            <Button variant="default" size="small" onClick={goBack ?? (() => router.push('/'))}>
              <ChevronLeftIcon size={16} />
              Voltar
            </Button>
          </div>
        )}
        {children}
      </main>
      <Footer className={classes.Footer} style={{ maxWidth }} />
      <GoToTopButton target="header" />
    </div>
  );
}
