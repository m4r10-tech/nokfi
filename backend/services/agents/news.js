/**
 * services/agents/news.js — S23: whats_new, «¿qué hay de nuevo desde la última vez?».
 * Nokfi recuerda hasta dónde ha leído cada clave (event_cursors). La marca solo se mueve al leerlo todo por orden:
 * con `since`, `types` o `cursor` se relee sin tocarla (si no, lo de otros tipos se perdería sin haberlo visto).
 */
'use strict';

const E = require('../../db/events');
const Ev = require('../events');
const I = require('./input');
const Page = require('../../utils/page');

const FIRST_DAYS = 7;

function whatsNew({ license, apiKey, livemode, body = {} }) {
  const f = I.given(body), err = I.check(f, { since: I.any, types: I.any, limit: I.any, cursor: I.any });
  if (err) return err;
  const t = Ev.readTypes(f.types), s = Ev.readSince(f.since), c = Ev.readCursor(f.cursor), no = t.error || s.error || c.error;
  if (no) return no;
  const limit = Page.clampLimit(f.limit, 25, 100), now = new Date(), again = !!(s.since || t.types || c.after !== undefined), mark = E.getCursor(apiKey.id);
  const first = new Date(now.getTime() - FIRST_DAYS * 86400000).toISOString(), end = E.lastId(license.id, livemode);
  const from = c.after !== undefined ? { after: c.after, since: s.since || '' } : s.since ? { since: s.since } : mark ? { after: mark.last_id } : { since: first };
  const rows = E.listEvents(license.id, livemode, { ...from, types: t.types, limit: limit + 1 }), page = rows.slice(0, limit), has_more = rows.length > limit, last = page[page.length - 1];
  // Lo entregado, no lo que hay: si quedan más, la próxima vez sigue por ahí.
  if (!again) E.setCursor(apiKey.id, has_more ? last.id : Math.max(end, mark?.last_id || 0), has_more ? last.created_at : now.toISOString());
  return { status: 200, body: {
    since: s.since || (c.after !== undefined ? null : mark?.seen_at || first), events: Ev.complete(license.id, page, apiKey.id),
    counts: E.countEvents(license.id, livemode, { ...from, types: t.types }), has_more, ...(again ? { next_cursor: has_more ? Ev.cursorOf(last.id) : null } : {})
  } };
}

module.exports = { whatsNew };
