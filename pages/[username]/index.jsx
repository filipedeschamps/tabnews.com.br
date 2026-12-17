import { getStaticPropsRevalidate } from 'next-swr';
import { useState } from 'react';
import useSWR from 'swr';

import {
  ActionList,
  ActionMenu,
  Button,
  ButtonWithLoader,
  CharacterCount,
  DefaultLayout,
  Editor,
  Flash,
  FormControl,
  IconButton,
  Label,
  LabelGroup,
  NavItem,
  NavList,
  PastTime,
  TabCashCount,
  TabCoinCount,
  useConfirm,
  UserHeader,
  Viewer,
} from '@/TabNewsUI';
import { CircleSlashIcon, GearIcon, KebabHorizontalIcon } from '@/TabNewsUI/icons';
import { NotFoundError } from 'errors';
import { createErrorMessage, useUser } from 'interface';
import authorization from 'models/authorization.js';
import content from 'models/content.js';
import removeMarkdown from 'models/remove-markdown';
import user from 'models/user.js';
import validator from 'models/validator.js';

import classes from './index.module.css';

export default function Page({ userFound: userFoundFallback, metadata }) {
  const {
    data: { body: userFound },
    mutate: userFoundMutate,
  } = useSWR(`/api/v1/users/${userFoundFallback.username}`, {
    fallbackData: { body: userFoundFallback },
    revalidateOnMount: false,
  });

  function onUpdate(updatedUser) {
    userFoundMutate({ body: updatedUser }, { revalidate: false });
  }

  return (
    <DefaultLayout metadata={{ ...metadata, title: `${userFound.username}` }}>
      <UserProfile key={userFound.id} userFound={userFound} onUpdate={onUpdate} />
    </DefaultLayout>
  );
}

const DESCRIPTION_MAX_LENGTH = 5_000;

function UserProfile({ userFound, onUpdate }) {
  const { user } = useUser();
  const [globalMessageObject, setGlobalMessageObject] = useState(null);
  const [isEditingDescription, setIsEditingDescription] = useState(false);

  const isAuthenticatedUser = user && user.username === userFound.username;
  const canUpdate = isAuthenticatedUser && user?.features?.includes('update:user');
  const canUpdateDescription = canUpdate || user?.features?.includes('update:user:others');

  function handleEditDescription() {
    setGlobalMessageObject(null);
    setIsEditingDescription(true);
  }

  function handleEditSuccess(newUser) {
    setIsEditingDescription(false);
    onUpdate(newUser);
  }

  return (
    <>
      {globalMessageObject?.position === 'main' && (
        <Flash variant={globalMessageObject.type} className={classes.MainFlash}>
          {globalMessageObject.text}
        </Flash>
      )}

      <UserHeader username={userFound.username}>
        <UserFeatures userFound={userFound} />
        <OptionsMenu
          canUpdate={canUpdate}
          isAuthenticatedUser={isAuthenticatedUser}
          onNuke={onUpdate}
          setGlobalMessageObject={setGlobalMessageObject}
          user={user}
          userFound={userFound}
        />
      </UserHeader>

      <div className={classes.StatsRow}>
        <div className={classes.StatsGroup}>
          {userFound.tabcoins !== undefined && <TabCoinCount amount={userFound.tabcoins} mode="full" />}

          {userFound.tabcash !== undefined && <TabCashCount amount={userFound.tabcash} mode="full" />}

          <div className={classes.PastTimeWrapper}>
            <PastTime date={userFound.created_at} formatText={(date) => `Membro há ${date}`} direction="ne" />
          </div>
        </div>
      </div>

      {userFound.description && !isEditingDescription && (
        <>
          <div className={classes.DescriptionHeader}>
            <span className={classes.DescriptionTitle}>Descrição</span>
            {canUpdateDescription && (
              <Button variant="invisible" className={classes.EditDescriptionButton} onClick={handleEditDescription}>
                Editar descrição
              </Button>
            )}
          </div>

          <div className={classes.DescriptionViewer}>
            <Viewer value={userFound.description} clobberPrefix={`${userFound.username}-content-`} />
          </div>
        </>
      )}

      {!userFound.description && canUpdateDescription && !isEditingDescription && (
        <Button className={classes.CreateDescriptionButton} onClick={handleEditDescription}>
          Criar descrição
        </Button>
      )}

      {isEditingDescription && (
        <DescriptionForm
          user={userFound}
          onCancel={() => setIsEditingDescription(false)}
          onSuccess={handleEditSuccess}
          globalMessageObject={globalMessageObject}
          setGlobalMessageObject={setGlobalMessageObject}
          isAuthenticatedUser={isAuthenticatedUser}
        />
      )}

      {!isEditingDescription && globalMessageObject?.position === 'description' && (
        <Flash variant={globalMessageObject.type} className={classes.DescriptionFlash}>
          {globalMessageObject.text}
        </Flash>
      )}
    </>
  );
}

function DescriptionForm({
  user,
  onCancel,
  onSuccess,
  globalMessageObject,
  setGlobalMessageObject,
  isAuthenticatedUser,
}) {
  const [description, setDescription] = useState(user.description ?? '');
  const [isPosting, setIsPosting] = useState(false);
  const [errorObject, setErrorObject] = useState();

  const confirm = useConfirm();

  async function handleSubmit(event) {
    event.preventDefault();

    clearMessages();

    if (user.description === description) {
      setGlobalMessageObject({
        type: 'warning',
        position: 'description',
        text: 'A descrição não foi alterada.',
      });
      return;
    }

    const confirmSubmit = !isAuthenticatedUser
      ? await confirm({
          title: 'Tem certeza que deseja salvar as alterações?',
          content: (
            <span>
              Você está editando a descrição do usuário &quot;<span className={classes.BoldText}>{user.username}</span>
              &quot;.
            </span>
          ),
        })
      : true;

    if (!confirmSubmit) return;

    setIsPosting(true);

    try {
      const response = await fetch(`/api/v1/users/${user.username}`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description: description }),
      });

      const responseBody = await response.json();

      if (response.status === 200) {
        setGlobalMessageObject({
          type: 'success',
          position: 'description',
          text: 'Descrição salva com sucesso!',
        });
        onSuccess(responseBody);
        return;
      }

      if (response.status === 400) {
        setErrorObject(responseBody);
        return;
      }

      if (response.status >= 403) {
        setGlobalMessageObject({
          type: 'danger',
          position: 'description',
          text: createErrorMessage(responseBody),
        });
      }
    } catch (error) {
      setGlobalMessageObject({
        type: 'danger',
        position: 'description',
        text: 'Não foi possível se conectar ao TabNews. Por favor, verifique sua conexão.',
      });
    } finally {
      setIsPosting(false);
    }
  }

  async function handleCancel() {
    const confirmCancel =
      description !== user.description
        ? await confirm({
            title: 'Tem certeza que deseja sair da edição?',
            content: 'A alteração não foi salva e será perdida.',
          })
        : true;

    if (!confirmCancel) return;

    clearMessages();
    onCancel();
  }

  function handleDescriptionChange(value) {
    setDescription(value);
    clearMessages();
  }

  function clearMessages() {
    setErrorObject(undefined);
    setGlobalMessageObject(null);
  }

  function handleKeyDown(event) {
    if (isPosting) return;
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      handleSubmit(event);
    } else if (event.key === 'Escape') {
      handleCancel();
    }
  }

  return (
    <form className={classes.Form} onSubmit={handleSubmit}>
      <FormControl id="description">
        {/* Label styled similar to the "read" view so it is in the same position */}
        <FormControl.Label className={classes.FormLabel}>Descrição</FormControl.Label>
        <Editor
          autoFocus
          isInvalid={errorObject?.key === 'description' || description.length > DESCRIPTION_MAX_LENGTH}
          value={description}
          onChange={handleDescriptionChange}
          onKeyDown={handleKeyDown}
          clobberPrefix={`${user.username}-content-`}
        />

        <div className={classes.CharacterCountRow}>
          {errorObject?.key === 'description' && (
            <FormControl.Validation variant="error">{errorObject.message}</FormControl.Validation>
          )}

          <CharacterCount maxLength={DESCRIPTION_MAX_LENGTH} value={description} />
        </div>
      </FormControl>

      {globalMessageObject?.position === 'description' && (
        <Flash variant={globalMessageObject.type} className={classes.FormFlash}>
          {globalMessageObject.text}
        </Flash>
      )}

      <div className={classes.FormActions}>
        <Button
          variant="invisible"
          type="button"
          disabled={isPosting}
          className={classes.CancelButton}
          onClick={handleCancel}>
          Cancelar
        </Button>

        <ButtonWithLoader variant="primary" type="submit" isLoading={isPosting}>
          Salvar
        </ButtonWithLoader>
      </div>
    </form>
  );
}

function UserFeatures({ userFound }) {
  if (!userFound?.features?.length) return null;

  return (
    <LabelGroup className={classes.FeaturesGroup}>
      {userFound.features.includes('nuked') && <Label variant="danger">nuked</Label>}
    </LabelGroup>
  );
}

function OptionsMenu({ canUpdate, isAuthenticatedUser, onNuke, setGlobalMessageObject, user, userFound }) {
  const confirm = useConfirm();

  async function handleNuke() {
    setGlobalMessageObject(null);

    const confirmDelete1 = await confirm({
      title: `Atenção: Você está realizando um Nuke!`,
      content: `Deseja banir o usuário "${userFound.username}" e desfazer todas as suas ações?`,
      confirmButtonType: 'danger',
    });

    if (!confirmDelete1) return;

    // Fake delay to avoid multiple accidental clicks
    await new Promise((r) => setTimeout(r, 1000));

    const confirmDelete2 = await confirm({
      title: `Nuke em "${userFound.username}"`,
      content: `Confirme novamente esta operação.`,
      confirmButtonType: 'danger',
    });

    if (!confirmDelete2) return;

    const payload = {
      ban_type: 'nuke',
    };

    const response = await fetch(`/api/v1/users/${userFound.username}`, {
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

    setGlobalMessageObject({
      type: 'danger',
      position: 'main',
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

    setGlobalMessageObject({
      type: response.status === 201 ? 'success' : 'danger',
      position: 'main',
      text: response.status === 201 ? `Domínio "${domain}" bloqueado.` : createErrorMessage(responseBody),
    });
  }

  const canNuke =
    !isAuthenticatedUser && user?.features?.includes('ban:user') && !userFound?.features?.includes('nuked');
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

export async function getStaticPaths() {
  const relevantResults = await content.findWithStrategy({
    strategy: 'relevant',
    where: {
      parent_id: null,
      status: 'published',
    },
    attributes: {
      exclude: ['body'],
    },
    page: 1,
    per_page: 100,
  });

  const paths = relevantResults.rows.map((content) => {
    return {
      params: {
        username: content.owner_username,
      },
    };
  });

  return {
    paths,
    fallback: 'blocking',
  };
}

export const getStaticProps = getStaticPropsRevalidate(async (context) => {
  const userTryingToGet = user.createAnonymous();

  try {
    context.params = validator(context.params, {
      username: 'required',
    });
  } catch (error) {
    return {
      notFound: true,
    };
  }

  let secureUserFound;

  try {
    const userFound = await user.findOneByUsername(context.params.username, { withBalance: true });

    secureUserFound = authorization.filterOutput(userTryingToGet, 'read:user', userFound);
  } catch (error) {
    // `user` model will throw a `NotFoundError` if the user is not found.
    if (error instanceof NotFoundError) {
      return {
        notFound: true,
        revalidate: 1,
      };
    }

    throw error;
  }

  let pageDescription = `Acompanhe as publicações e conteúdos de ${secureUserFound.username} no TabNews.`;

  if (secureUserFound.description) {
    pageDescription = removeMarkdown(secureUserFound.description, { maxLength: 150 });

    if (pageDescription.length < 50) {
      pageDescription = `${pageDescription} | Perfil de ${secureUserFound.username} no TabNews`;
    }
  }

  return {
    props: {
      userFound: JSON.parse(JSON.stringify(secureUserFound)),
      metadata: {
        description: pageDescription,
      },
    },

    revalidate: 10,
  };
});
