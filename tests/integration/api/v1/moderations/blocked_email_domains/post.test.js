import { version as uuidVersion } from 'uuid';

import blockedEmailDomain from 'models/blocked-email-domain.js';
import orchestrator from 'tests/orchestrator.js';
import RequestBuilder from 'tests/request-builder';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.dropAllTables();
  await orchestrator.runPendingMigrations();
});

describe('POST /api/v1/moderations/blocked_email_domains', () => {
  describe('Anonymous user', () => {
    test('Blocking a domain', async () => {
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');

      const { response, responseBody } = await requestBuilder.post({ domain: 'anonymous-spam.com' });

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
      expect(await blockedEmailDomain.isBlocked('anonymous-spam.com')).toBe(false);
    });
  });

  describe('Default user', () => {
    test('Blocking a domain', async () => {
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser();

      const { response, responseBody } = await requestBuilder.post({ domain: 'default-spam.com' });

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
      expect(await blockedEmailDomain.isBlocked('default-spam.com')).toBe(false);
    });
  });

  describe('User with "ban:user" feature', () => {
    let requestBuilder;

    beforeAll(async () => {
      requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser({ with: ['ban:user'] });
    });

    test('Blocking a domain', async () => {
      const { response, responseBody } = await requestBuilder.post({ domain: 'spam.com' });

      expect.soft(response.status).toBe(201);
      expect(responseBody).toStrictEqual({
        id: responseBody.id,
        domain: 'spam.com',
        created_at: responseBody.created_at,
      });
      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
    });

    test('Blocking a domain with uppercase letters and spaces', async () => {
      const { response, responseBody } = await requestBuilder.post({ domain: '  Upper-SPAM.com ' });

      expect.soft(response.status).toBe(201);
      expect(responseBody).toStrictEqual({
        id: responseBody.id,
        domain: 'upper-spam.com',
        created_at: responseBody.created_at,
      });
    });

    test('Blocking an invalid domain', async () => {
      const { response, responseBody } = await requestBuilder.post({ domain: 'user@invalid-spam.com' });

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

    test('Blocking without "domain"', async () => {
      const { response, responseBody } = await requestBuilder.post({ other: 'value' });

      expect.soft(response.status).toBe(400);
      expect(responseBody).toStrictEqual({
        name: 'ValidationError',
        message: '"domain" é um campo obrigatório.',
        action: 'Ajuste os dados enviados e tente novamente.',
        status_code: 400,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:VALIDATOR:FINAL_SCHEMA',
        key: 'domain',
        type: 'any.required',
      });
    });

    test('Blocking a domain already blocked', async () => {
      await requestBuilder.post({ domain: 'repeated-spam.com' });
      const eventBefore = await orchestrator.getLastEvent();

      const { response, responseBody } = await requestBuilder.post({ domain: 'REPEATED-spam.com' });

      expect.soft(response.status).toBe(400);
      expect(responseBody).toStrictEqual({
        name: 'ValidationError',
        message: 'O domínio "repeated-spam.com" já está bloqueado.',
        action: 'Bloqueie outro domínio.',
        status_code: 400,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:BLOCKED_EMAIL_DOMAIN:BLOCK:ALREADY_BLOCKED',
        key: 'domain',
      });
      expect((await orchestrator.getLastEvent()).id).toBe(eventBefore.id);
    });

    test('Blocking a safe domain', async () => {
      const { response, responseBody } = await requestBuilder.post({ domain: 'gmail.com' });

      expect.soft(response.status).toBe(400);
      expect(responseBody).toStrictEqual({
        name: 'ValidationError',
        message: 'O domínio "gmail.com" não pode ser bloqueado.',
        action: 'Este domínio é usado por muitas pessoas. Bloqueie outro domínio.',
        status_code: 400,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:BLOCKED_EMAIL_DOMAIN:BLOCK:SAFE_DOMAIN',
        key: 'domain',
      });
      expect(await blockedEmailDomain.isBlocked('gmail.com')).toBe(false);
    });
  });
});
