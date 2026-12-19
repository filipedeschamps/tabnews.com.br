import { useState } from 'react';

import {
  ActionList,
  ActionMenu,
  ButtonWithLoader,
  Flash,
  Heading,
  IconButton,
  Label,
  LabelGroup,
  NavItem,
  NavList,
  UnderlineNav,
  UnderlineNavItem,
  useConfirm,
} from '@/TabNewsUI';
import { CircleSlashIcon, GearIcon, KebabHorizontalIcon } from '@/TabNewsUI/icons';
import { createErrorMessage, useUser } from 'interface';

import classes from './index.module.css';

export default function UserHeader(props) {
  // Recomeça o estado local (nuke, mensagens) ao navegar para outro usuário.
  return <UserHeaderContent key={props.userFound.id} {...props} />;
}

function UserHeaderContent({ userFound, onUpdate, rootContentCount, childContentCount, adContentCount }) {
  const { username } = userFound;
  const [messageObject, setMessageObject] = useState(null);
  const [wasNuked, setWasNuked] = useState(false);
  const [emailDomain, setEmailDomain] = useState(null);

  const isNuked = wasNuked || !!userFound.features?.includes('nuked');

  function handleNuke(nukedUser, nukedUserEmailDomain) {
    setWasNuked(true);
    setEmailDomain(nukedUserEmailDomain);
    onUpdate?.(nukedUser);
  }

  return (
    <>
      {messageObject && (
        <Flash variant={messageObject.type} className={classes.Flash}>
          {messageObject.text}
        </Flash>
      )}

      <div className={classes.Header}>
        <Heading as="h1" className={classes.Title}>
          {username}
        </Heading>

        {isNuked && (
          <LabelGroup className={classes.FeaturesGroup}>
            <Label variant="danger">nuked</Label>
          </LabelGroup>
        )}

        <OptionsMenu username={username} isNuked={isNuked} onNuke={handleNuke} setMessageObject={setMessageObject} />
      </div>

      {emailDomain && <EmailDomainBlock domain={emailDomain.domain} initialStatus={emailDomain.status} />}

      <UnderlineNav aria-label={`Conteúdos de ${username}`} className={classes.Nav}>
        <UnderlineNavItem href={`/${username}`}>Perfil</UnderlineNavItem>

        <UnderlineNavItem
          href={{
            pathname: '/[username]/conteudos/[page]',
            query: { username, page: 1 },
          }}
          counter={rootContentCount ? rootContentCount.toLocaleString('pt-BR') : undefined}>
          Publicações
        </UnderlineNavItem>

        <UnderlineNavItem
          href={{
            pathname: '/[username]/comentarios/[page]',
            query: { username, page: 1 },
          }}
          counter={childContentCount ? childContentCount.toLocaleString('pt-BR') : undefined}>
          Comentários
        </UnderlineNavItem>

        <UnderlineNavItem
          href={{
            pathname: '/[username]/classificados/[page]',
            query: { username, page: 1 },
          }}
          counter={adContentCount ? adContentCount.toLocaleString('pt-BR') : undefined}>
          Classificados
        </UnderlineNavItem>
      </UnderlineNav>
    </>
  );
}

function OptionsMenu({ username, isNuked, onNuke, setMessageObject }) {
  const { user } = useUser();
  const confirm = useConfirm();

  const isAuthenticatedUser = user && user.username === username;
  const canUpdate = isAuthenticatedUser && user?.features?.includes('update:user');
  const canNuke = !isAuthenticatedUser && user?.features?.includes('ban:user') && !isNuked;

  async function handleNuke() {
    setMessageObject(null);

    const confirmDelete1 = await confirm({
      title: `Atenção: Você está realizando um Nuke!`,
      content: `Deseja banir o usuário "${username}" e desfazer todas as suas ações?`,
      confirmButtonType: 'danger',
    });

    if (!confirmDelete1) return;

    // Fake delay to avoid multiple accidental clicks
    await new Promise((r) => setTimeout(r, 1000));

    const confirmDelete2 = await confirm({
      title: `Nuke em "${username}"`,
      content: `Confirme novamente esta operação.`,
      confirmButtonType: 'danger',
    });

    if (!confirmDelete2) return;

    const payload = {
      ban_type: 'nuke',
    };

    const response = await fetch(`/api/v1/users/${username}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await response.json();

    if (response.status === 200) {
      // O domínio não pode ir para o cache do perfil.
      const { email_domain: emailDomain, ...nukedUser } = responseBody;
      onNuke(nukedUser, emailDomain);
      return;
    }

    setMessageObject({
      type: 'danger',
      text: createErrorMessage(responseBody),
    });
  }

  if (!canNuke && !canUpdate) {
    return null;
  }

  return (
    <ActionMenu>
      <ActionMenu.Anchor>
        <IconButton
          className={classes.OptionsButton}
          size="small"
          icon={KebabHorizontalIcon}
          aria-label="Editar usuário"
        />
      </ActionMenu.Anchor>
      <ActionMenu.Overlay>
        <ActionList>
          {canUpdate && (
            <NavItem href="/perfil">
              <NavList.LeadingVisual>
                <GearIcon />
              </NavList.LeadingVisual>
              Editar perfil
            </NavItem>
          )}
          {canNuke && (
            <ActionList.Item variant="danger" onSelect={handleNuke}>
              <ActionList.LeadingVisual>
                <CircleSlashIcon />
              </ActionList.LeadingVisual>
              Nuke
            </ActionList.Item>
          )}
        </ActionList>
      </ActionMenu.Overlay>
    </ActionMenu>
  );
}

function EmailDomainBlock({ domain, initialStatus }) {
  const [status, setStatus] = useState(initialStatus);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  async function handleBlock() {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/v1/moderations/blocked_email_domains', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ domain }),
      });

      const responseBody = await response.json();

      if (response.status === 201) {
        setStatus('justBlocked');
        return;
      }

      if (responseBody.error_location_code === 'MODEL:BLOCKED_EMAIL_DOMAIN:BLOCK:ALREADY_BLOCKED') {
        setStatus('blocked');
        return;
      }

      setErrorMessage(createErrorMessage(responseBody));
    } catch {
      setErrorMessage('Não foi possível se conectar ao TabNews. Por favor, verifique sua conexão.');
    } finally {
      setIsLoading(false);
    }
  }

  if (status === 'justBlocked') {
    return (
      <Flash variant="success" className={classes.Flash}>
        Domínio <code className={classes.Domain}>{domain}</code> bloqueado. Novos cadastros com ele serão banidos
        automaticamente.
      </Flash>
    );
  }

  if (status === 'blocked') {
    return (
      <Flash className={classes.Flash}>
        O domínio <code className={classes.Domain}>{domain}</code> já está bloqueado. Novos cadastros com ele são
        banidos automaticamente.
      </Flash>
    );
  }

  if (status === 'safe') {
    return (
      <Flash className={classes.Flash}>
        O domínio <code className={classes.Domain}>{domain}</code> não pode ser bloqueado, porque é usado por muitas
        pessoas.
      </Flash>
    );
  }

  return (
    <Flash variant="warning" className={classes.Flash}>
      <div className={classes.EmailDomainBlock}>
        <span>
          Deseja bloquear também o domínio <code className={classes.Domain}>{domain}</code>? Novos cadastros com ele
          serão banidos automaticamente.
        </span>
        <ButtonWithLoader variant="danger" size="small" isLoading={isLoading} onClick={handleBlock}>
          Bloquear domínio
        </ButtonWithLoader>
      </div>
      {errorMessage && <p className={classes.EmailDomainBlockError}>{errorMessage}</p>}
    </Flash>
  );
}
