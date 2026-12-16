import parseLinkHeader from 'parse-link-header';

import blockedEmailDomain from 'models/blocked-email-domain.js';
import orchestrator from 'tests/orchestrator.js';
import RequestBuilder from 'tests/request-builder';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.dropAllTables();
  await orchestrator.runPendingMigrations();
});

describe('GET /api/v1/moderations/blocked_email_domains', () => {
  describe('Anonymous user', () => {
    test('Listing blocked domains', async () => {
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');

      const { response, responseBody } = await requestBuilder.get();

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
    });
  });

  describe('Default user', () => {
    test('Listing blocked domains', async () => {
      const requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser();

      const { response, responseBody } = await requestBuilder.get();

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
    });
  });

  describe('User with "ban:user" feature', () => {
    let requestBuilder;

    beforeAll(async () => {
      requestBuilder = new RequestBuilder('/api/v1/moderations/blocked_email_domains');
      await requestBuilder.buildUser({ with: ['ban:user'] });
    });

    test('Listing with no blocked domains', async () => {
      const { response, responseBody } = await requestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(responseBody).toStrictEqual([]);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('0');
    });

    test('Listing with pagination', async () => {
      const first = await blockedEmailDomain.block('first-spam.com');
      const second = await blockedEmailDomain.block('second-spam.com');
      const third = await blockedEmailDomain.block('third-spam.com');

      const { response, responseBody } = await requestBuilder.get('?page=1&per_page=2');

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('3');
      expect(parseLinkHeader(response.headers.get('Link'))).toStrictEqual({
        first: {
          page: '1',
          per_page: '2',
          rel: 'first',
          url: `${orchestrator.webserverUrl}/api/v1/moderations/blocked_email_domains?page=1&per_page=2`,
        },
        next: {
          page: '2',
          per_page: '2',
          rel: 'next',
          url: `${orchestrator.webserverUrl}/api/v1/moderations/blocked_email_domains?page=2&per_page=2`,
        },
        last: {
          page: '2',
          per_page: '2',
          rel: 'last',
          url: `${orchestrator.webserverUrl}/api/v1/moderations/blocked_email_domains?page=2&per_page=2`,
        },
      });
      expect(responseBody).toStrictEqual([
        { id: third.id, domain: 'third-spam.com', created_at: third.created_at.toISOString() },
        { id: second.id, domain: 'second-spam.com', created_at: second.created_at.toISOString() },
      ]);

      const { responseBody: page2ResponseBody } = await requestBuilder.get('?page=2&per_page=2');

      expect(page2ResponseBody).toStrictEqual([
        { id: first.id, domain: 'first-spam.com', created_at: first.created_at.toISOString() },
      ]);
    });

    test('Listing with an invalid "page"', async () => {
      const { response, responseBody } = await requestBuilder.get('?page=abc');

      expect.soft(response.status).toBe(400);
      expect(responseBody).toStrictEqual({
        name: 'ValidationError',
        message: '"page" deve ser do tipo Number.',
        action: 'Ajuste os dados enviados e tente novamente.',
        status_code: 400,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:VALIDATOR:FINAL_SCHEMA',
        key: 'page',
        type: 'number.base',
      });
    });
  });
});
