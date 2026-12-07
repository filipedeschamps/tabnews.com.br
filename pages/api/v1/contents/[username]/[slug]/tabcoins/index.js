import { createRouter } from 'next-connect';

import { NotFoundError, UnprocessableEntityError, ValidationError } from 'errors';
import database from 'infra/database.js';
import authentication from 'models/authentication.js';
import authorization from 'models/authorization.js';
import balance from 'models/balance.js';
import cacheControl from 'models/cache-control';
import content from 'models/content.js';
import controller from 'models/controller.js';
import event from 'models/event.js';
import validator from 'models/validator.js';

const MAX_VOTES_PER_USER = 3;
const MAX_VOTES_PER_IP = 3;

const MAX_TRANSACTION_ATTEMPTS = 5;
const RETRY_BASE_DELAY_MS = 50;
const RETRY_MAX_DELAY_MS = 2000;

export default createRouter()
  .use(controller.injectRequestMetadata)
  .use(authentication.injectAnonymousOrUser)
  .use(controller.logRequest)
  .use(cacheControl.noCache)
  .post(postValidationHandler, authorization.canRequest('update:content'), postHandler)
  .handler(controller.handlerOptions);

function postValidationHandler(request, response, next) {
  const cleanQueryValues = validator(request.query, {
    username: 'required',
    slug: 'required',
  });

  request.query = cleanQueryValues;

  const cleanBodyValues = validator(request.body, {
    transaction_type: 'required',
  });

  request.body = cleanBodyValues;

  return next();
}

async function postHandler(request, response) {
  const userTryingToPost = request.context.user;

  const contentFound = await content.findOne({
    where: {
      owner_username: request.query.username,
      slug: request.query.slug,
      status: 'published',
    },
  });

  if (!contentFound) {
    throw new NotFoundError({
      message: `O conteúdo informado não foi encontrado no sistema.`,
      action: 'Verifique se o "slug" está digitado corretamente.',
      stack: new Error().stack,
      errorLocationCode: 'CONTROLLER:CONTENT:TABCOINS:CONTENT_NOT_FOUND',
      key: 'slug',
    });
  }

  if (userTryingToPost.id === contentFound.owner_id) {
    throw new UnprocessableEntityError({
      message: `Você não pode realizar esta operação em conteúdos de sua própria autoria.`,
      action: 'Realize esta operação em conteúdos de outros usuários.',
      stack: new Error().stack,
      errorLocationCode: 'CONTROLLER:CONTENT:TABCOINS:OWN_CONTENT',
      key: 'tabcoins',
    });
  }

  // TODO: Refactor firewall.js to accept other parameters such as content.id
  // and move this function to there.
  await canIpUpdateContentTabCoins(request.context.clientIp, contentFound.id);

  let currentContentTabCoinsBalance;

  await tabcoinsTransaction(null, MAX_TRANSACTION_ATTEMPTS);

  async function tabcoinsTransaction(transaction, remainingAttempts) {
    if (!transaction) {
      transaction = await database.transaction();
    }

    try {
      await transaction.query('BEGIN');
      await transaction.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');

      // Runs inside the SERIALIZABLE transaction so concurrent votes from the
      // same user can't all read a count below the limit and insert together.
      await canUserUpdateContentTabCoins(userTryingToPost.id, contentFound.id, transaction);

      const tabCoinsRequiredAmount = 2;

      const currentEvent = await event.create(
        {
          type: 'update:content:tabcoins',
          originator_user_id: request.context.user.id,
          originator_ip: request.context.clientIp,
          metadata: {
            transaction_type: request.body.transaction_type,
            from_user_id: userTryingToPost.id,
            content_owner_id: contentFound.owner_id,
            content_id: contentFound.id,
            amount: tabCoinsRequiredAmount,
          },
        },
        {
          transaction: transaction,
        },
      );

      currentContentTabCoinsBalance = await balance.rateContent(
        {
          contentId: contentFound.id,
          contentOwnerId: contentFound.owner_id,
          fromUserId: userTryingToPost.id,
          transactionType: request.body.transaction_type,
        },
        {
          eventId: currentEvent.id,
          transaction: transaction,
        },
      );

      await transaction.query('COMMIT');
      await transaction.release();
    } catch (error) {
      await transaction.query('ROLLBACK');

      if (
        error.databaseErrorCode === database.errorCodes.SERIALIZATION_FAILURE ||
        error.stack?.startsWith('error: could not serialize access due to read/write dependencies among transaction')
      ) {
        if (remainingAttempts > 0) {
          await delayBeforeRetry(remainingAttempts);
          await tabcoinsTransaction(transaction, remainingAttempts - 1);
        } else {
          await transaction.release();
          throw new UnprocessableEntityError({
            message: `Muitos votos ao mesmo tempo.`,
            action: 'Tente realizar esta operação mais tarde.',
            errorLocationCode: 'CONTROLLER:CONTENT:TABCOINS:SERIALIZATION_FAILURE',
          });
        }
      } else {
        await transaction.release();
        throw error;
      }
    }
  }

  const secureOutputValues = authorization.filterOutput(
    userTryingToPost,
    'read:content:tabcoins',
    currentContentTabCoinsBalance,
  );

  return response.status(201).json(secureOutputValues);
}

// Exponential backoff with jitter, so concurrent transactions that conflicted
// don't retry at the same instant and conflict again.
async function delayBeforeRetry(remainingAttempts) {
  const currentAttempt = MAX_TRANSACTION_ATTEMPTS - remainingAttempts;
  const exponentialDelay = Math.min(RETRY_BASE_DELAY_MS * 2 ** currentAttempt, RETRY_MAX_DELAY_MS);
  const jitter = Math.random() * 0.3 * exponentialDelay;

  await new Promise((resolve) => setTimeout(resolve, exponentialDelay + jitter));
}

async function canIpUpdateContentTabCoins(clientIp, contentId) {
  const results = await database.query({
    text: `
      SELECT
        count(*)
      FROM
        events
      WHERE
        type = 'update:content:tabcoins'
        AND originator_ip = $1
        AND metadata->>'content_id' = $2
        AND created_at > NOW() - INTERVAL '72 hours'
      ;`,
    values: [clientIp, contentId],
  });

  if (Number(results.rows[0].count) >= MAX_VOTES_PER_IP) {
    throw new ValidationError({
      message: 'Você está tentando qualificar muitas vezes o mesmo conteúdo.',
      action: 'Esta operação não poderá ser repetida dentro de 72 horas.',
    });
  }
}

async function canUserUpdateContentTabCoins(userId, contentId, transaction) {
  const results = await transaction.query({
    text: `
      SELECT
        count(*)
      FROM
        content_tabcoin_operations
      WHERE
        recipient_id = $1
        AND originator_type = 'user'
        AND originator_id = $2
      ;`,
    values: [contentId, userId],
  });

  if (Number(results.rows[0].count) >= MAX_VOTES_PER_USER) {
    throw new ValidationError({
      message: 'Você já qualificou este conteúdo o número máximo de vezes.',
      action: `Cada usuário pode qualificar o mesmo conteúdo no máximo ${MAX_VOTES_PER_USER} vezes.`,
    });
  }
}
