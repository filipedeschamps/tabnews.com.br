import { createRouter } from 'next-connect';

import database from 'infra/database.js';
import authentication from 'models/authentication.js';
import authorization from 'models/authorization.js';
import blockedEmailDomain from 'models/blocked-email-domain.js';
import cacheControl from 'models/cache-control';
import controller from 'models/controller.js';
import event from 'models/event.js';
import validator from 'models/validator.js';

export default createRouter()
  .use(controller.injectRequestMetadata)
  .use(authentication.injectAnonymousOrUser)
  .use(controller.logRequest)
  .use(cacheControl.noCache)
  .get(getValidationHandler, authorization.canRequest('ban:user'), getHandler)
  .post(postValidationHandler, authorization.canRequest('ban:user'), postHandler)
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
  const results = await blockedEmailDomain.findAllWithPagination({
    page: request.query.page,
    per_page: request.query.per_page,
  });

  const secureOutputValues = authorization.filterOutput(
    request.context.user,
    'read:blocked_email_domain:list',
    results.rows,
  );

  controller.injectPaginationHeaders(results.pagination, [], request, response);

  return response.status(200).json(secureOutputValues);
}

function postValidationHandler(request, response, next) {
  const cleanValues = validator(request.body, {
    domain: 'required',
  });

  request.body = cleanValues;

  return next();
}

async function postHandler(request, response) {
  const userTryingToBlock = request.context.user;

  const transaction = await database.transaction();
  let blockedDomain;

  try {
    await transaction.query('BEGIN');

    blockedDomain = await blockedEmailDomain.block(request.body.domain, { transaction });

    await event.create(
      {
        type: 'block:email_domain',
        originator_user_id: userTryingToBlock.id,
        originator_ip: request.context.clientIp,
        metadata: {
          domain: blockedDomain.domain,
        },
      },
      { transaction },
    );

    await transaction.query('COMMIT');
  } catch (error) {
    await transaction.query('ROLLBACK');
    throw error;
  } finally {
    await transaction.release();
  }

  const secureOutputValues = authorization.filterOutput(userTryingToBlock, 'read:blocked_email_domain', blockedDomain);

  return response.status(201).json(secureOutputValues);
}
