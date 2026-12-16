import blockedEmailDomain from 'models/blocked-email-domain.js';
import orchestrator from 'tests/orchestrator.js';
import RequestBuilder from 'tests/request-builder';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.dropAllTables();
  await orchestrator.runPendingMigrations();
});

describe('DELETE /api/v1/moderations/blocked_email_domains/[domain]', () => {
  describe('Anonymous user', () => {
    test('Unblocking a domain', async () => {
      await blockedEmailDomain.block('anonymous-spam.com');
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');

      const { response, responseBody } = await requestBuilder.delete('/anonymous-spam.com');

      expect.soft(response.status).toBe(403);
      expect(responseBody).toStrictEqual({
        name: 'ForbiddenError',
        message: 'Usuário não pode executar esta operação.',
        action: 'Verifique se este usuário possui a feature "ban:user".',
        status_code: 403,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:AUTHORIZATION:CAN_REQUEST:FEATURE_NOT_FOUND',
      });
      expect(await blockedEmailDomain.isBlocked('anonymous-spam.com')).toBe(true);
    });
  });

  describe('Default user', () => {
    test('Unblocking a domain', async () => {
      await blockedEmailDomain.block('default-spam.com');
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser();

      const { response, responseBody } = await requestBuilder.delete('/default-spam.com');

      expect.soft(response.status).toBe(403);
      expect(responseBody).toStrictEqual({
        name: 'ForbiddenError',
        message: 'Usuário não pode executar esta operação.',
        action: 'Verifique se este usuário possui a feature "ban:user".',
        status_code: 403,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:AUTHORIZATION:CAN_REQUEST:FEATURE_NOT_FOUND',
      });
      expect(await blockedEmailDomain.isBlocked('default-spam.com')).toBe(true);
    });
  });

  describe('User with "ban:user" feature', () => {
    let requestBuilder;

    beforeAll(async () => {
      requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser({ with: ['ban:user'] });
    });

    test('Unblocking a domain', async () => {
      const blocked = await blockedEmailDomain.block('spam.com');

      const { response, responseBody } = await requestBuilder.delete('/SPAM.com');

      expect.soft(response.status).toBe(200);
      expect(responseBody).toStrictEqual({
        id: blocked.id,
        domain: 'spam.com',
        created_at: blocked.created_at.toISOString(),
      });
      expect(await blockedEmailDomain.isBlocked('spam.com')).toBe(false);
    });

    test('Unblocking a domain that is not blocked', async () => {
      const { response, responseBody } = await requestBuilder.delete('/not-blocked.com');

      expect.soft(response.status).toBe(404);
      expect(responseBody).toStrictEqual({
        name: 'NotFoundError',
        message: 'O domínio "not-blocked.com" não está bloqueado.',
        action: 'Verifique se o domínio está digitado corretamente.',
        status_code: 404,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:BLOCKED_EMAIL_DOMAIN:UNBLOCK:NOT_FOUND',
        key: 'domain',
      });
    });

    test('Unblocking an invalid domain', async () => {
      const { response, responseBody } = await requestBuilder.delete('/not_a_domain');

      expect.soft(response.status).toBe(400);
      expect(responseBody).toStrictEqual({
        name: 'ValidationError',
        message: '"domain" deve conter um domínio válido.',
        action: 'Ajuste os dados enviados e tente novamente.',
        status_code: 400,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:VALIDATOR:FINAL_SCHEMA',
        key: 'domain',
        type: 'string.domain',
      });
    });
  });
});
