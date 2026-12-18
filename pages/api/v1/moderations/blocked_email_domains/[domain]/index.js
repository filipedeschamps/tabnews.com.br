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
  .delete(deleteValidationHandler, authorization.canRequest('ban:user'), deleteHandler)
  .handler(controller.handlerOptions);

function deleteValidationHandler(request, response, next) {
  const cleanValues = validator(request.query, {
    domain: 'required',
  });

  request.query = cleanValues;

  return next();
}

async function deleteHandler(request, response) {
  const userTryingToUnblock = request.context.user;

  const transaction = await database.transaction();
  let unblockedDomain;

  try {
    await transaction.query('BEGIN');

    unblockedDomain = await blockedEmailDomain.unblock(request.query.domain, { transaction });

    await event.create(
      {
        type: 'unblock:email_domain',
        originator_user_id: userTryingToUnblock.id,
        originator_ip: request.context.clientIp,
        metadata: {
          domain: unblockedDomain.domain,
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

  const secureOutputValues = authorization.filterOutput(
    userTryingToUnblock,
    'read:blocked_email_domain',
    unblockedDomain,
  );

  return response.status(200).json(secureOutputValues);
}
