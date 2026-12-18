import { useRouter } from 'next/router';
import parseLinkHeader from 'parse-link-header';
import { Fragment, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';

import {
  ButtonWithLoader,
  DefaultLayout,
  EmptyState,
  Flash,
  FormControl,
  Heading,
  IconButton,
  Pagination,
  PastTime,
  SkeletonLoader,
  TextInput,
  useConfirm,
} from '@/TabNewsUI';
import { CircleSlashIcon, MentionIcon, XIcon } from '@/TabNewsUI/icons';
import { createErrorMessage, useUser } from 'interface';

import classes from './index.module.css';

const basePath = '/moderacao/dominios';
const apiPath = '/api/v1/moderations/blocked_email_domains';

export default function BlockedEmailDomainsPage() {
  const { user, isLoading: userIsLoading } = useUser();
  const router = useRouter();
  const confirm = useConfirm();
  const [globalMessageObject, setGlobalMessageObject] = useState(null);

  const { page } = router.query;
  const isLoading = userIsLoading || !page;
  const shouldFetch = !isLoading && user?.features?.includes('ban:user');

  const {
    data: { body: domainList, headers },
    mutate,
  } = useSWR(shouldFetch ? `${apiPath}?page=${page}` : null, {
    fallbackData: { body: [], headers: {} },
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  // O `fallbackData` não tem `headers.get`: sem ele, a lista ainda não chegou.
  const hasLoaded = typeof headers.get === 'function';
  const linkHeader = parseLinkHeader(headers.get?.('Link'));
  const pagination = {
    currentPage: Number(page) || 1,
    lastPage: Number(linkHeader?.last?.page) || 1,
    perPage: Number(linkHeader?.last?.per_page) || 30,
  };
  const isPastLastPage = !!linkHeader && domainList.length === 0 && pagination.currentPage > pagination.lastPage;
  const lastPageHref = `${basePath}/${pagination.lastPage}`;

  useEffect(() => {
    if (isLoading || shouldFetch) return;

    router.replace('/');
  }, [isLoading, router, shouldFetch]);

  useEffect(() => {
    if (isPastLastPage) router.replace(lastPageHref);
  }, [isPastLastPage, lastPageHref, router]);

  async function handleBlocked(blockedDomain) {
    setGlobalMessageObject({ type: 'success', text: `Domínio "${blockedDomain.domain}" bloqueado.` });

    if (pagination.currentPage === 1) {
      await mutate();
    } else {
      await router.push(`${basePath}/1`);
    }
  }

  async function handleUnblock(domain) {
    setGlobalMessageObject(null);

    const confirmUnblock = await confirm({
      title: 'Desbloquear domínio',
      content: `Deseja desbloquear o domínio "${domain}"? Usuários já banidos continuam banidos.`,
    });

    if (!confirmUnblock) return;

    try {
      const response = await fetch(`${apiPath}/${encodeURIComponent(domain)}`, { method: 'DELETE' });
      const responseBody = await response.json();

      if (response.status === 200) {
        setGlobalMessageObject({ type: 'success', text: `Domínio "${domain}" desbloqueado.` });
        await mutate();
        return;
      }

      setGlobalMessageObject({ type: 'danger', text: createErrorMessage(responseBody) });
    } catch {
      setGlobalMessageObject({
        type: 'danger',
        text: 'Não foi possível se conectar ao TabNews. Por favor, verifique sua conexão.',
      });
    }
  }

  const listNumberStart = pagination.perPage * (pagination.currentPage - 1) + 1;

  return (
    <DefaultLayout
      metadata={{
        title: `Página ${pagination.currentPage} · Domínios bloqueados`,
        description: 'Domínios de e-mail bloqueados no cadastro.',
      }}>
      <div className={classes.Wrapper}>
        <div className={classes.Header}>
          <Heading as="h1" className={classes.Title}>
            Domínios bloqueados
          </Heading>
          <p className={classes.Description}>
            Cadastros novos com um destes domínios são banidos automaticamente, sem aviso. Contas existentes não são
            afetadas.
          </p>
        </div>

        <BlockForm onBlocked={handleBlocked} onSubmit={() => setGlobalMessageObject(null)} />

        {globalMessageObject && <Flash variant={globalMessageObject.type}>{globalMessageObject.text}</Flash>}

        {!hasLoaded && <DomainListLoading />}

        {hasLoaded && domainList.length === 0 && !isPastLastPage && (
          <EmptyState title="Nenhum domínio bloqueado" icon={CircleSlashIcon} />
        )}

        {hasLoaded && domainList.length > 0 && (
          <>
            <ol className={classes.List} start={listNumberStart}>
              {domainList.map((blockedDomain) => (
                <li key={blockedDomain.id} className={classes.Item}>
                  <span className={classes.Domain}>
                    <span className={classes.At}>@</span>
                    {blockedDomain.domain}
                  </span>
                  <PastTime
                    className={classes.Metadata}
                    formatText={(date) => `há ${date}`}
                    direction="ne"
                    date={blockedDomain.created_at}
                  />
                  <IconButton
                    icon={XIcon}
                    variant="invisible"
                    size="small"
                    aria-label={`Desbloquear ${blockedDomain.domain}`}
                    className={classes.Unblock}
                    onClick={() => handleUnblock(blockedDomain.domain)}
                  />
                </li>
              ))}
            </ol>

            <Pagination currentPage={pagination.currentPage} lastPage={pagination.lastPage} basePath={basePath} />
          </>
        )}
      </div>
    </DefaultLayout>
  );
}

function DomainListLoading() {
  const itemHeight = 30;
  const textHeight = 16;
  const textY = (itemHeight - textHeight) / 2;
  const domainWidths = [150, 110, 180, 130, 160];

  return (
    <SkeletonLoader
      title="Carregando domínios..."
      style={{ height: `${domainWidths.length * itemHeight}px`, width: '100%' }}
      uniqueKey="blocked-email-domain-list-loading">
      {domainWidths.map((domainWidth, index) => {
        const y = index * itemHeight + textY;

        return (
          <Fragment key={index}>
            <rect x="0" y={y + 2} rx="4" ry="4" width="14" height="12" />
            <rect x="26" y={y} rx="5" ry="5" width={domainWidth} height={textHeight} />
            <rect x={domainWidth + 38} y={y + 2} rx="4" ry="4" width="64" height="12" />
          </Fragment>
        );
      })}
    </SkeletonLoader>
  );
}

function BlockForm({ onBlocked, onSubmit }) {
  const domainInputRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    onSubmit();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(apiPath, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ domain: domainInputRef.current.value }),
      });

      const responseBody = await response.json();

      if (response.status === 201) {
        domainInputRef.current.value = '';
        await onBlocked(responseBody);
        return;
      }

      // Erro de validação vai para o campo sem o `error_id`, como nos outros formulários.
      setErrorMessage(response.status === 400 ? responseBody.message : createErrorMessage(responseBody));
    } catch {
      setErrorMessage('Não foi possível se conectar ao TabNews. Por favor, verifique sua conexão.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className={classes.Form} onSubmit={handleSubmit}>
      <FormControl id="domain" className={classes.FormControl}>
        <FormControl.Label visuallyHidden>Bloquear domínio</FormControl.Label>
        <TextInput
          ref={domainInputRef}
          leadingVisual={MentionIcon}
          onChange={() => setErrorMessage(null)}
          name="domain"
          placeholder="exemplo.com"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          block={true}
        />
        {errorMessage && <FormControl.Validation variant="error">{errorMessage}</FormControl.Validation>}
      </FormControl>

      <ButtonWithLoader variant="danger" type="submit" isLoading={isLoading}>
        Bloquear
      </ButtonWithLoader>
    </form>
  );
}
