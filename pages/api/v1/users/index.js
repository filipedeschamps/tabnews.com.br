import { createRouter } from 'next-connect';
import { randomUUID as uuidV4 } from 'node:crypto';

import { ValidationError } from 'errors';
import database from 'infra/database.js';
import activation from 'models/activation.js';
import authentication from 'models/authentication.js';
import authorization from 'models/authorization.js';
import ban from 'models/ban.js';
import blockedEmailDomain from 'models/blocked-email-domain.js';
import cacheControl from 'models/cache-control';
import controller from 'models/controller.js';
import event from 'models/event.js';
import firewall from 'models/firewall';
import removeMarkdown from 'models/remove-markdown';
import user from 'models/user.js';
import validator from 'models/validator.js';

export default createRouter()
  .use(controller.injectRequestMetadata)
  .use(authentication.injectAnonymousOrUser)
  .use(controller.logRequest)
  .use(cacheControl.noCache)
  .get(getValidationHandler, authorization.canRequest('read:user:list'), getHandler)
  .post(postValidationHandler, authorization.canRequest('create:user'), firewall.canRequest('create:user'), postHandler)
  .handler(controller.handlerOptions);

function getValidationHandler(request, response, next) {
  const cleanValues = validator(request.query, {
    page: 'optional',
    per_page: 'optional',
  });

  request.query = cleanValues;

  return next();
}

async function getHandler(request, response) {
  const userTryingToList = request.context.user;

  const results = await user.findAllWithPagination({
    page: request.query.page,
    per_page: request.query.per_page,
  });

  const userList = results.rows;

  const secureOutputValues = authorization.filterOutput(userTryingToList, 'read:user:list', userList);

  for (const userObject of secureOutputValues) {
    userObject.description = removeMarkdown(userObject.description, { maxLength: 255 });
  }

  controller.injectPaginationHeaders(results.pagination, [], request, response);

  return response.status(200).json(secureOutputValues);
}

function postValidationHandler(request, response, next) {
  const cleanValues = validator(request.body, {
    username: 'required',
    email: 'required',
    password: 'required',
  });

  request.body = cleanValues;

  return next();
}

async function postHandler(request, response) {
  const userTryingToCreate = request.context.user;
  const insecureInputValues = request.body;
  const secureInputValues = authorization.filterInput(userTryingToCreate, 'create:user', insecureInputValues);

  // Antes de criar o usuário, para uma falha aqui não deixar o cadastro pela metade.
  const isEmailDomainBlocked = await blockedEmailDomain.isBlocked(secureInputValues.email);

  let newUser;
  try {
    newUser = await user.create(secureInputValues);

    await event.create({
      type: 'create:user',
      originator_user_id: request.context.user.id || newUser.id,
      originator_ip: request.context.clientIp,
      metadata: {
        id: newUser.id,
      },
    });

    if (isEmailDomainBlocked) {
      await nukeUserFromBlockedEmailDomain(newUser);
    } else {
      await activation.createAndSendActivationEmail(newUser);
    }
  } catch (error) {
    if (error instanceof ValidationError && error.key === 'email') {
      const now = new Date();
      newUser = {
        id: uuidV4(),
        username: secureInputValues.username,
        description: secureInputValues.description || '',
        features: ['read:activation_token'],
        tabcoins: 0,
        tabcash: 0,
        created_at: now,
        updated_at: now,
      };
    } else {
      throw error;
    }
  }

  // Sempre o `newUser` de antes do ban: a resposta não pode revelar o bloqueio.
  const secureOutputValues = authorization.filterOutput(newUser, 'read:user', newUser);

  return response.status(201).json(secureOutputValues);
}

async function nukeUserFromBlockedEmailDomain(newUser) {
  const transaction = await database.transaction();

  try {
    await transaction.query('BEGIN');

    const currentEvent = await event.create(
      {
        type: 'ban:user',
        originator_user_id: null,
        metadata: {
          ban_type: 'nuke',
          user_id: newUser.id,
          blocked_email_domain: blockedEmailDomain.extractDomain(newUser.email),
        },
      },
      { transaction },
    );

    await ban.nuke(newUser.id, {
      event: currentEvent,
      transaction,
    });

    await transaction.query('COMMIT');
  } catch (error) {
    await transaction.query('ROLLBACK');
    throw error;
  } finally {
    await transaction.release();
  }
}
