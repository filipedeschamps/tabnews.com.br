import { NotFoundError } from 'errors';
import database from 'infra/database';
import content from 'models/content';
import pagination from 'models/pagination';
import user from 'models/user';

import eventTypes from './event-types';

async function findByEventId(eventId) {
  const relatedEvents = await findAllRelatedEvents(eventId);
  const foundRequestedEvent = relatedEvents.find((event) => event.id === eventId);

  if (!foundRequestedEvent || !eventTypes.firewall.includes(foundRequestedEvent.type)) {
    throw new NotFoundError({
      message: `O id "${eventId}" não foi encontrado no sistema.`,
      action: 'Verifique se o "id" está digitado corretamente.',
      stack: new Error().stack,
      errorLocationCode: 'MODEL:FIREWALL:FIND_BY_EVENT_ID:NOT_FOUND',
      key: 'id',
    });
  }

  const affectedData = await getAffectedData(relatedEvents);

  return {
    affected: affectedData,
    events: relatedEvents,
  };
}

async function findAllWithPagination(values) {
  const offset = (values.page - 1) * values.per_page;

  const firewallEventsQuery = {
    text: `
      SELECT
        *,
        COUNT(*) OVER()::INTEGER AS total_rows
      FROM
        events
      WHERE
        type = ANY($1)
      ORDER BY
        created_at DESC
      LIMIT $2 OFFSET $3
    ;`,
    values: [eventTypes.firewall, values.per_page, offset],
  };

  const firewallEventsResults = await database.query(firewallEventsQuery);

  values.total_rows = firewallEventsResults.rows[0]?.total_rows ?? (await countFirewallEvents());

  const firewallEvents = firewallEventsResults.rows.map(({ total_rows, ...event }) => event);

  if (!firewallEvents.length) {
    return {
      affected: { users: [] },
      events: [],
      pagination: pagination.get(values),
    };
  }

  const reviewEvents = await findReviewEvents(firewallEvents.map(({ id }) => id));
  const events = [...firewallEvents, ...reviewEvents].sort((first, second) => second.created_at - first.created_at);

  return {
    affected: await getAffectedData(events),
    events,
    pagination: pagination.get(values),
  };
}

async function countFirewallEvents() {
  const query = {
    text: 'SELECT COUNT(*)::INTEGER AS total_rows FROM events WHERE type = ANY($1);',
    values: [eventTypes.firewall],
  };

  const results = await database.query(query);
  return results.rows[0].total_rows;
}

async function findReviewEvents(firewallEventIds) {
  const query = {
    text: `
      SELECT
        *
      FROM
        events
      WHERE
        type = ANY($1)
        AND metadata->'related_events' ?| $2::text[]
    ;`,
    values: [eventTypes.review, firewallEventIds],
  };

  const results = await database.query(query);
  return results.rows;
}

async function getAffectedData(events) {
  const usersIds = new Set();
  const contentsIds = new Set();
  const affectedData = {};

  for (const event of events) {
    event.metadata.users?.forEach((userId) => usersIds.add(userId));
    event.metadata.contents?.forEach((contentId) => contentsIds.add(contentId));
  }

  if (contentsIds.size) {
    affectedData.contents = await content.findAll({
      where: {
        id: Array.from(contentsIds),
      },
    });

    for (const content of affectedData.contents) {
      usersIds.add(content.owner_id);
    }
  }

  affectedData.users = await user.findAll({
    where: {
      id: Array.from(usersIds),
    },
  });

  return affectedData;
}

async function findAllRelatedEvents(id) {
  const query = {
    text: `
    WITH RECURSIVE related_events AS (
      SELECT
        id,
        jsonb_array_elements_text(metadata->'contents') AS content_id,
        jsonb_array_elements_text(metadata->'users') AS user_id
      FROM
        events
      WHERE
        id = $1

    UNION

      SELECT
        e.id,
        jsonb_array_elements_text(e.metadata->'contents') AS content_id,
        jsonb_array_elements_text(e.metadata->'users') AS user_id
      FROM
        events e
      INNER JOIN related_events ON
        e.metadata->'contents' ? related_events.content_id OR
        e.metadata->'users' ? related_events.user_id
    )

    SELECT DISTINCT
      events.*
    FROM
      events
    INNER JOIN related_events ON
      events.id = related_events.id
    ;`,
    values: [id],
  };

  const results = await database.query(query);
  return results.rows;
}

export default Object.freeze({
  findAllRelatedEvents,
  findAllWithPagination,
  findByEventId,
});
