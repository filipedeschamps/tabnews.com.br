import { useState } from 'react';

import {
  ActionList,
  ActionMenu,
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

  const isNuked = wasNuked || !!userFound.features?.includes('nuked');

  function handleNuke(nukedUser) {
    setWasNuked(true);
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
      const { blockable_email_domain: blockableEmailDomain, ...nukedUser } = responseBody;
      onNuke(nukedUser);

      if (blockableEmailDomain) await handleBlockEmailDomain(blockableEmailDomain);
      return;
    }

    setMessageObject({
      type: 'danger',
      text: createErrorMessage(responseBody),
    });
  }

  async function handleBlockEmailDomain(domain) {
    // Fake delay to avoid multiple accidental clicks
    await new Promise((r) => setTimeout(r, 1000));

    const confirmBlock = await confirm({
      title: 'Bloquear domínio de e-mail',
      content: `Deseja bloquear também o domínio "${domain}"? Novos cadastros com ele serão banidos automaticamente.`,
      confirmButtonType: 'danger',
    });

    if (!confirmBlock) return;

    const response = await fetch('/api/v1/moderations/blocked_email_domains', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ domain }),
    });

    const responseBody = await response.json();

    setMessageObject({
      type: response.status === 201 ? 'success' : 'danger',
      text: response.status === 201 ? `Domínio "${domain}" bloqueado.` : createErrorMessage(responseBody),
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
