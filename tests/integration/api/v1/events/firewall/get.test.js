import { randomUUID } from 'node:crypto';
import parseLinkHeader from 'parse-link-header';
import { version as uuidVersion } from 'uuid';

import orchestrator from 'tests/orchestrator';
import RequestBuilder from 'tests/request-builder';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.dropAllTables();
  await orchestrator.runPendingMigrations();
  await orchestrator.createFirewallTestFunctions();
});

describe('GET /api/v1/events/firewall', () => {
  describe('Anonymous user', () => {
    test('Should not list firewall events', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(403);

      expect(responseBody).toStrictEqual({
        name: 'ForbiddenError',
        message: 'Usuário não pode executar esta operação.',
        action: 'Verifique se este usuário possui a feature "read:firewall:list".',
        status_code: 403,
        error_id: responseBody.error_id,
        request_id: responseBody.request_id,
        error_location_code: 'MODEL:AUTHORIZATION:CAN_REQUEST:FEATURE_NOT_FOUND',
      });

      expect(uuidVersion(responseBody.error_id)).toBe(4);
      expect(uuidVersion(responseBody.request_id)).toBe(4);
    });
  });

  describe('Default user', () => {
    test('Should not list firewall events', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser();

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(403);
      expect(responseBody.action).toBe('Verifique se este usuário possui a feature "read:firewall:list".');
    });
  });

  describe('User with "read:firewall" feature only', () => {
    test('Should not list firewall events', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall'] });

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(403);
      expect(responseBody.action).toBe('Verifique se este usuário possui a feature "read:firewall:list".');
    });
  });

  describe('User with "read:firewall:list" feature', () => {
    beforeEach(async () => {
      await orchestrator.dropAllTables();
      await orchestrator.runPendingMigrations();
      await orchestrator.createFirewallTestFunctions();
    });

    test('Without firewall events', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      const user = await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      // An event that is not from the firewall.
      await orchestrator.createContent({ owner_id: user.id, status: 'published', title: 'Not a firewall event' });

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('0');
      expect(parseLinkHeader(response.headers.get('Link'))).toStrictEqual({
        first: {
          page: '1',
          per_page: '30',
          rel: 'first',
          url: `${orchestrator.webserverUrl}/api/v1/events/firewall?page=1&per_page=30`,
        },
        last: {
          page: '1',
          per_page: '30',
          rel: 'last',
          url: `${orchestrator.webserverUrl}/api/v1/events/firewall?page=1&per_page=30`,
        },
      });

      expect(responseBody).toStrictEqual({ affected: { users: [] }, events: [] });
    });

    test('With a "firewall:block_users" event', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const { user1, user2, firewallEvent } = await createBlockUsersEvent();

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('1');

      const expectedAffectedUsers = mapAffectedUsersData(user1, user2);

      expect(responseBody).toStrictEqual({
        affected: {
          users: expectedAffectedUsers,
        },
        events: [
          {
            created_at: firewallEvent.created_at.toISOString(),
            id: firewallEvent.id,
            metadata: {
              from_rule: 'create:user',
              users: expectedAffectedUsers.map((user) => user.id),
            },
            originator_user_id: null,
            type: 'firewall:block_users',
          },
        ],
      });
    });

    test('With a "firewall:block_contents:text_root" event', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const contentsRequestBuilder = new RequestBuilder('/api/v1/contents');
      const owner = await contentsRequestBuilder.buildUser();

      const { responseBody: content1 } = await createContentViaApi(contentsRequestBuilder);
      const { responseBody: content2 } = await createContentViaApi(contentsRequestBuilder);
      const { response: content3Response } = await createContentViaApi(contentsRequestBuilder);

      expect.soft(content3Response.status).toBe(429);

      const firewallEvent = await orchestrator.getLastEvent();

      expect(firewallEvent.type).toBe('firewall:block_contents:text_root');

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('1');

      expect(responseBody).toStrictEqual({
        affected: {
          contents: mapAffectedContentsData(content1, content2),
          users: mapUsersData(owner),
        },
        events: [
          {
            created_at: firewallEvent.created_at.toISOString(),
            id: firewallEvent.id,
            metadata: {
              from_rule: 'create:content:text_root',
              contents: [content1.id, content2.id],
            },
            originator_user_id: owner.id,
            type: 'firewall:block_contents:text_root',
          },
        ],
      });
    });

    test('With "firewall:block_users" and "firewall:block_contents:text_root" events', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const { user1, user2, firewallEvent: blockUsersEvent } = await createBlockUsersEvent();

      const contentsRequestBuilder = new RequestBuilder('/api/v1/contents');
      const owner = await contentsRequestBuilder.buildUser();

      const { responseBody: content1 } = await createContentViaApi(contentsRequestBuilder);
      const { responseBody: content2 } = await createContentViaApi(contentsRequestBuilder);
      await createContentViaApi(contentsRequestBuilder);

      const blockContentsEvent = await orchestrator.getLastEvent();

      expect(blockContentsEvent.type).toBe('firewall:block_contents:text_root');

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('2');
      expect(responseBody.events.map(({ id }) => id)).toStrictEqual([blockContentsEvent.id, blockUsersEvent.id]);
      expect(responseBody.affected.contents).toStrictEqual(mapAffectedContentsData(content1, content2));
      expect(responseBody.affected.users).toHaveLength(3);
      expect(responseBody.affected.users).toStrictEqual(
        expect.arrayContaining([...mapAffectedUsersData(user1, user2), ...mapUsersData(owner)]),
      );
    });

    test('With a reviewed "firewall:block_users" event', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const { firewallEvent } = await createBlockUsersEvent();

      const reviewRequestBuilder = new RequestBuilder(`/api/v1/moderations/review_firewall/${firewallEvent.id}`);
      const reviewer = await reviewRequestBuilder.buildUser({ with: ['read:firewall', 'review:firewall'] });
      const { response: reviewResponse } = await reviewRequestBuilder.post({ action: 'undo' });

      expect.soft(reviewResponse.status).toBe(200);

      const reviewEvent = await orchestrator.getLastEvent();

      const { response, responseBody } = await firewallRequestBuilder.get();

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('1');

      expect(responseBody.events).toStrictEqual([
        {
          created_at: reviewEvent.created_at.toISOString(),
          id: reviewEvent.id,
          metadata: {
            related_events: [firewallEvent.id],
            users: firewallEvent.metadata.users,
          },
          originator_user_id: reviewer.id,
          type: 'moderation:unblock_users',
        },
        expect.objectContaining({ id: firewallEvent.id, type: 'firewall:block_users' }),
      ]);
    });

    test('With more firewall events than "per_page"', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const { firewallEvent: firstFirewallEvent } = await createBlockUsersEvent();

      const usersRequestBuilder = new RequestBuilder('/api/v1/users');
      const { response: user4Response } = await usersRequestBuilder.post({
        username: 'fourthUser',
        email: 'fourth-user@gmail.com',
        password: 'password',
      });

      expect.soft(user4Response.status).toBe(429);

      const secondFirewallEvent = await orchestrator.getLastEvent();

      expect(secondFirewallEvent.id).not.toBe(firstFirewallEvent.id);

      const { response: page1Response, responseBody: page1ResponseBody } =
        await firewallRequestBuilder.get('?per_page=1');

      expect.soft(page1Response.status).toBe(200);
      expect(page1Response.headers.get('X-Pagination-Total-Rows')).toBe('2');

      const page1LinkHeader = parseLinkHeader(page1Response.headers.get('Link'));

      expect(page1LinkHeader.next.page).toBe('2');
      expect(page1LinkHeader.last.page).toBe('2');
      expect(page1ResponseBody.events.map(({ id }) => id)).toStrictEqual([secondFirewallEvent.id]);

      const { response: page2Response, responseBody: page2ResponseBody } =
        await firewallRequestBuilder.get('?page=2&per_page=1');

      expect.soft(page2Response.status).toBe(200);
      expect(parseLinkHeader(page2Response.headers.get('Link')).prev.page).toBe('1');
      expect(page2ResponseBody.events.map(({ id }) => id)).toStrictEqual([firstFirewallEvent.id]);
    });

    test('With a page after the last one', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      await createBlockUsersEvent();

      const { response, responseBody } = await firewallRequestBuilder.get('?page=2');

      expect.soft(response.status).toBe(200);
      expect(response.headers.get('X-Pagination-Total-Rows')).toBe('1');
      expect(parseLinkHeader(response.headers.get('Link')).prev.page).toBe('1');
      expect(responseBody).toStrictEqual({ affected: { users: [] }, events: [] });
    });

    test('With an invalid "per_page"', async () => {
      const firewallRequestBuilder = new RequestBuilder('/api/v1/events/firewall');
      await firewallRequestBuilder.buildUser({ with: ['read:firewall:list'] });

      const { response, responseBody } = await firewallRequestBuilder.get('?per_page=101');

      expect.soft(response.status).toBe(400);
      expect(responseBody.key).toBe('per_page');
    });
  });
});

async function createBlockUsersEvent() {
  const usersRequestBuilder = new RequestBuilder('/api/v1/users');

  const { responseBody: user1 } = await usersRequestBuilder.post({
    username: 'firstUser',
    email: 'first-user@gmail.com',
    password: 'password',
  });
  const { responseBody: user2 } = await usersRequestBuilder.post({
    username: 'secondUser',
    email: 'second-user@gmail.com',
    password: 'password',
  });
  const { response: user3Response } = await usersRequestBuilder.post({
    username: 'thirdUser',
    email: 'third-user@gmail.com',
    password: 'password',
  });

  expect.soft(user3Response.status).toBe(429);

  const firewallEvent = await orchestrator.getLastEvent();

  expect(firewallEvent.type).toBe('firewall:block_users');

  return { user1, user2, firewallEvent };
}

function mapAffectedUsersData(...affected) {
  return affected.map((user) => ({
    ...user,
    features: [],
  }));
}

async function createContentViaApi(contentsRequestBuilder) {
  return await contentsRequestBuilder.post({
    title: `New content - ${randomUUID()}`,
    body: 'body',
    status: 'published',
  });
}

function mapAffectedContentsData(...affected) {
  return affected.map((content) => ({
    body: content.body,
    children_deep_count: 0,
    created_at: content.created_at,
    deleted_at: null,
    id: content.id,
    owner_id: content.owner_id,
    owner_username: content.owner_username,
    parent_id: content.parent_id,
    published_at: content.published_at,
    slug: content.slug,
    source_url: content.source_url,
    status: 'firewall',
    tabcoins: content.tabcoins,
    tabcoins_credit: content.tabcoins_credit,
    tabcoins_debit: content.tabcoins_debit,
    title: content.title,
    type: content.type,
    updated_at: content.updated_at,
  }));
}

function mapUsersData(...users) {
  return users.map((user) => ({
    id: user.id,
    username: user.username,
    created_at: user.created_at.toISOString(),
    updated_at: user.updated_at.toISOString(),
    description: user.description,
    features: user.features,
    tabcash: 0,
    tabcoins: 0,
  }));
}
