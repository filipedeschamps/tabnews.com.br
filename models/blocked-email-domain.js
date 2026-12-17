import { NotFoundError, ValidationError } from 'errors';
import database from 'infra/database.js';
import pagination from 'models/pagination.js';
import validator from 'models/validator.js';

// Trava contra bloqueios acidentais de provedores grandes. Não é uma lista exaustiva.
const SAFE_EMAIL_DOMAINS = Object.freeze([
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'outlook.com.br',
  'live.com',
  'yahoo.com',
  'yahoo.com.br',
  'icloud.com',
]);

// Aceita um e-mail ou um domínio.
function extractDomain(emailOrDomain) {
  return emailOrDomain.slice(emailOrDomain.lastIndexOf('@') + 1);
}

function isSafe(emailOrDomain) {
  return SAFE_EMAIL_DOMAINS.includes(extractDomain(emailOrDomain));
}

async function isBlocked(emailOrDomain, options = {}) {
  const query = {
    text: `
      SELECT
        1
      FROM
        blocked_email_domains
      WHERE
        domain = $1
      LIMIT
        1
    ;`,
    values: [extractDomain(emailOrDomain)],
  };

  const results = await database.query(query, options);
  return results.rowCount > 0;
}

async function findAllWithPagination(values) {
  const offset = (values.page - 1) * values.per_page;

  const query = {
    text: `
      SELECT
        id,
        domain,
        created_at,
        COUNT(*) OVER()::INTEGER as total_rows
      FROM
        blocked_email_domains
      ORDER BY
        created_at DESC,
        domain ASC
      LIMIT
        $1
      OFFSET
        $2
    ;`,
    values: [values.per_page, offset],
  };

  const queryResults = await database.query(query);

  values.total_rows = queryResults.rows[0]?.total_rows ?? (await countTotalRows());

  return {
    rows: queryResults.rows,
    pagination: pagination.get(values),
  };
}

async function countTotalRows() {
  const results = await database.query('SELECT COUNT(*)::INTEGER as total_rows FROM blocked_email_domains;');
  return results.rows[0].total_rows;
}

async function block(domain, options = {}) {
  const cleanValues = validator({ domain }, { domain: 'required' });

  if (isSafe(cleanValues.domain)) {
    throw new ValidationError({
      message: `O domínio "${cleanValues.domain}" não pode ser bloqueado.`,
      action: 'Este domínio é usado por muitas pessoas. Bloqueie outro domínio.',
      stack: new Error().stack,
      errorLocationCode: 'MODEL:BLOCKED_EMAIL_DOMAIN:BLOCK:SAFE_DOMAIN',
      key: 'domain',
    });
  }

  const query = {
    text: `
      INSERT INTO
        blocked_email_domains (domain)
      VALUES
        ($1)
      ON CONFLICT (domain) DO NOTHING
      RETURNING
        *
    ;`,
    values: [cleanValues.domain],
  };

  const results = await database.query(query, options);

  if (!results.rowCount) {
    throw new ValidationError({
      message: `O domínio "${cleanValues.domain}" já está bloqueado.`,
      action: 'Bloqueie outro domínio.',
      stack: new Error().stack,
      errorLocationCode: 'MODEL:BLOCKED_EMAIL_DOMAIN:BLOCK:ALREADY_BLOCKED',
      key: 'domain',
    });
  }

  return results.rows[0];
}

async function unblock(domain, options = {}) {
  const cleanValues = validator({ domain }, { domain: 'required' });

  const query = {
    text: `
      DELETE FROM
        blocked_email_domains
      WHERE
        domain = $1
      RETURNING
        *
    ;`,
    values: [cleanValues.domain],
  };

  const results = await database.query(query, options);

  if (!results.rowCount) {
    throw new NotFoundError({
      message: `O domínio "${cleanValues.domain}" não está bloqueado.`,
      action: 'Verifique se o domínio está digitado corretamente.',
      stack: new Error().stack,
      errorLocationCode: 'MODEL:BLOCKED_EMAIL_DOMAIN:UNBLOCK:NOT_FOUND',
      key: 'domain',
    });
  }

  return results.rows[0];
}

export default Object.freeze({
  extractDomain,
  isSafe,
  isBlocked,
  findAllWithPagination,
  block,
  unblock,
});
