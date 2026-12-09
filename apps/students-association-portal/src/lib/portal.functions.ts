import { z } from 'zod';
import { signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { ageFrom, findProfile, RANK, requireProfile, ROLES, toProfileView } from './portal.server';

const PRESIDENT_CODE = '2298';

export const getMe = signedInFn({ method: 'GET', description: "Returns the signed-in user's portal profile" }).handler(
  async ({ context }) => {
    const p = await findProfile(context.user.id);
    return p ? toProfileView(p) : null;
  },
);

export const createProfile = signedInFn({
  method: 'POST',
  description: 'Creates a profile at sign-up, banning anyone under 10 or over 17',
})
  .validator(
    z.object({
      username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_.]+$/),
      firstName: z.string().trim().min(1).max(60),
      lastName: z.string().trim().min(1).max(60),
      birthdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
  )
  .handler(async ({ data, context }) => {
    if (await findProfile(context.user.id)) throw new ZiteError('CONFLICT', 'You already have a profile.');
    const taken = await zite.profiles.findOne({ filters: { username: data.username } });
    if (taken) throw new ZiteError('CONFLICT', 'That username is taken.');
    const age = ageFrom(data.birthdate);
    const outOfRange = age < 10 || age > 17;
    await zite.profiles.create({
      record: {
        ...data,
        account: context.user.id,
        role: 'Student',
        banned: outOfRange,
        banReason: outOfRange ? 'Members must be between 10 and 17 years old.' : undefined,
      },
    });
  });

export const claimPresident = signedInFn({
  method: 'POST',
  description: 'Unlocks the Association President role with the president code',
})
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    if (data.code.trim() !== PRESIDENT_CODE) throw new ZiteError('BAD_REQUEST', 'That code is not valid.');
    const current = await zite.profiles.findOne({ filters: { role: 'Association President' } });
    if (current && current.id !== me.id)
      throw new ZiteError('CONFLICT', 'The Association President role is already claimed and locked.');
    await zite.profiles.update({ id: me.id, record: { role: 'Association President' } });
  });

export const listMembers = signedInFn({ method: 'GET', description: 'Lists members for administrators' }).handler(
  async ({ context }) => {
    await requireProfile(context.user.id, RANK.Administrator);
    const { records } = await zite.profiles.findAll({ sort: [{ field: 'username', direction: 'asc' }], limit: 2000 });
    return records.map(toProfileView);
  },
);

async function loadTarget(callerId: string, targetId: string) {
  const me = await requireProfile(callerId, RANK.Administrator);
  const target = await zite.profiles.findOne({ id: targetId });
  if (!target) throw new ZiteError('NOT_FOUND', 'No such member');
  if (target.id === me.id) throw new ZiteError('BAD_REQUEST', "You can't change your own account here.");
  const myRank = RANK[me.role ?? 'Student'];
  if ((RANK[target.role ?? 'Student'] ?? 0) >= myRank)
    throw new ZiteError('FORBIDDEN', 'You can only manage members ranked below you.');
  return { me, myRank, target };
}

export const setRole = signedInFn({ method: 'POST', description: 'Gives a member a role below your own' })
  .validator(z.object({ id: z.string(), role: z.enum(ROLES) }))
  .handler(async ({ data, context }) => {
    const { me, myRank, target } = await loadTarget(context.user.id, data.id);
    if (RANK[data.role] >= myRank) throw new ZiteError('FORBIDDEN', 'You can only give roles lower than yours.');
    await zite.profiles.update({ id: target.id, record: { role: data.role } });
    await zite.moderationLog.create({
      record: { action: 'Role change', actorUsername: me.username, targetUsername: target.username, details: `${target.role ?? 'Student'} → ${data.role}` },
    });
  });

export const setBanned = signedInFn({ method: 'POST', description: 'Bans or unbans a member below your rank' })
  .validator(z.object({ id: z.string(), banned: z.boolean(), reason: z.string().max(200).optional() }))
  .handler(async ({ data, context }) => {
    const { me, target } = await loadTarget(context.user.id, data.id);
    await zite.moderationLog.create({
      record: { action: data.banned ? 'Ban' : 'Unban', actorUsername: me.username, targetUsername: target.username, details: data.reason ?? '' },
    });
    await zite.profiles.update({
      id: target.id,
      record: { banned: data.banned, banReason: data.banned ? data.reason || 'Banned by an administrator.' : '' },
    });
  });

// ---------- Notifications ----------

export const listNotifications = signedInFn({ method: 'GET', description: 'Lists notifications' }).handler(
  async ({ context }) => {
    await requireProfile(context.user.id);
    const { records } = await zite.notifications.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 200 });
    return records.map(n => ({
      id: n.id,
      title: n.title ?? '',
      body: n.body ?? '',
      category: n.category ?? 'General',
      authorUsername: n.authorUsername ?? '',
      createdAt: n.createdAt ?? '',
      mine: [n.author ?? []].flat().includes(context.user.id),
    }));
  },
);

export const postNotification = signedInFn({ method: 'POST', description: 'Posts a notification' })
  .validator(
    z.object({
      title: z.string().trim().min(1).max(120),
      body: z.string().trim().min(1).max(5000),
      category: z.enum(['General', 'Staff-Student Relations']),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    const rank = RANK[me.role ?? 'Student'];
    const isLiaison = me.role === 'Liaison';
    if (rank < RANK.Administrator && !isLiaison) throw new ZiteError('FORBIDDEN', "Your role can't post notifications.");
    const category = isLiaison ? 'Staff-Student Relations' : data.category;
    await zite.notifications.create({
      record: { ...data, category, author: context.user.id, authorUsername: me.username },
    });
  });

export const deleteNotification = signedInFn({ method: 'POST', description: 'Deletes a notification' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    const n = await zite.notifications.findOne({ id: data.id });
    if (!n) throw new ZiteError('NOT_FOUND', 'Not found');
    const own = [n.author ?? []].flat().includes(context.user.id);
    if (!own && RANK[me.role ?? 'Student'] < RANK.Administrator) throw new ZiteError('FORBIDDEN', 'Not allowed');
    await zite.notifications.delete({ id: n.id });
  });

// ---------- News ----------

export const listNews = signedInFn({ method: 'GET', description: 'Lists news posts' }).handler(async ({ context }) => {
  await requireProfile(context.user.id);
  const { records } = await zite.newsPosts.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 200 });
  return records.map(n => ({
    id: n.id,
    title: n.title ?? '',
    body: n.body ?? '',
    videoUrl: n.videoUrl ?? '',
    authorUsername: n.authorUsername ?? '',
    createdAt: n.createdAt ?? '',
    mine: [n.author ?? []].flat().includes(context.user.id),
  }));
});

export const postNews = signedInFn({ method: 'POST', description: 'Publishes a news article or video' })
  .validator(
    z.object({
      title: z.string().trim().min(1).max(160),
      body: z.string().trim().max(20000),
      videoUrl: z.string().url().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    if (me.role !== 'Journalist' && me.role !== 'Association President')
      throw new ZiteError('FORBIDDEN', 'Only journalists can publish news.');
    if (!data.body && !data.videoUrl) throw new ZiteError('BAD_REQUEST', 'Add an article or a video.');
    await zite.newsPosts.create({ record: { ...data, author: context.user.id, authorUsername: me.username } });
  });

export const deleteNews = signedInFn({ method: 'POST', description: 'Deletes a news post' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    const n = await zite.newsPosts.findOne({ id: data.id });
    if (!n) throw new ZiteError('NOT_FOUND', 'Not found');
    const own = [n.author ?? []].flat().includes(context.user.id);
    if (!own && RANK[me.role ?? 'Student'] < RANK.Administrator) throw new ZiteError('FORBIDDEN', 'Not allowed');
    await zite.newsPosts.delete({ id: n.id });
  });

export const listModerationLog = signedInFn({ method: 'GET', description: 'Lists recent moderation actions for administrators' }).handler(
  async ({ context }) => {
    await requireProfile(context.user.id, RANK.Administrator);
    const { records } = await zite.moderationLog.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 200 });
    return records.map(r => ({
      id: r.id,
      action: r.action ?? '',
      actor: r.actorUsername ?? '',
      target: r.targetUsername ?? '',
      details: r.details ?? '',
      createdAt: r.createdAt ?? '',
    }));
  },
);

export const updateMyName = signedInFn({ method: 'POST', description: "Updates the signed-in member's first and last name" })
  .validator(z.object({ firstName: z.string().trim().min(1).max(60), lastName: z.string().trim().min(1).max(60) }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    await zite.profiles.update({ id: me.id, record: data });
  });

// ---------- Chat ----------

export const listChat = signedInFn({ method: 'GET', description: 'Lists the latest chat messages' }).handler(async ({ context }) => {
  await requireProfile(context.user.id);
  const { records } = await zite.chatMessages.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 150 });
  return records.reverse().map(m => ({
    id: m.id,
    body: m.body ?? '',
    username: m.authorUsername ?? '',
    role: m.authorRole ?? 'Student',
    createdAt: m.createdAt ?? '',
    mine: [m.author ?? []].flat().includes(context.user.id),
  }));
});

export const sendChat = signedInFn({ method: 'POST', description: 'Sends a chat message' })
  .validator(z.object({ body: z.string().trim().min(1).max(1000) }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    await zite.chatMessages.create({
      record: { body: data.body, author: context.user.id, authorUsername: me.username, authorRole: me.role ?? 'Student' },
    });
  });

export const deleteChat = signedInFn({ method: 'POST', description: 'Deletes a chat message' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const me = await requireProfile(context.user.id);
    const m = await zite.chatMessages.findOne({ id: data.id });
    if (!m) throw new ZiteError('NOT_FOUND', 'Not found');
    const own = [m.author ?? []].flat().includes(context.user.id);
    if (!own && RANK[me.role ?? 'Student'] < RANK.Administrator) throw new ZiteError('FORBIDDEN', 'Not allowed');
    await zite.chatMessages.delete({ id: m.id });
  });
