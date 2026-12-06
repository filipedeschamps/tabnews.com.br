import { useRouter } from 'next/router';
import parseLinkHeader from 'parse-link-header';
import { useEffect } from 'react';
import useSWR from 'swr';

import { DefaultLayout, UserList } from '@/TabNewsUI';
import { useUser } from 'interface';

const basePath = '/moderacao/usuarios';

export default function UsersPage() {
  const { user, isLoading: userIsLoading } = useUser();
  const router = useRouter();

  const { page } = router.query;
  const isLoading = userIsLoading || !page;
  const shouldFetch = !isLoading && user?.features?.includes('read:user:list');

  const {
    data: { body: userListFound, headers },
  } = useSWR(shouldFetch ? `/api/v1/users?page=${page}` : null, {
    fallbackData: { body: [], headers: {} },
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  const linkHeader = parseLinkHeader(headers.get?.('Link'));
  const pagination = {
    currentPage: Number(page) || 1,
    lastPage: Number(linkHeader?.last?.page) || 1,
    perPage: Number(linkHeader?.last?.per_page) || 30,
    basePath,
  };
  const isPastLastPage = !!linkHeader && userListFound.length === 0 && pagination.currentPage > pagination.lastPage;
  const lastPageHref = `${basePath}/${pagination.lastPage}`;

  useEffect(() => {
    if (isLoading || shouldFetch) return;

    router.replace('/');
  }, [isLoading, router, shouldFetch]);

  useEffect(() => {
    if (isPastLastPage) router.replace(lastPageHref);
  }, [isPastLastPage, lastPageHref, router]);

  return (
    <DefaultLayout
      metadata={{
        title: `Página ${pagination.currentPage} · Usuários`,
        description: 'Lista de usuários do TabNews.',
      }}>
      <UserList userList={userListFound} pagination={pagination} />
    </DefaultLayout>
  );
}
