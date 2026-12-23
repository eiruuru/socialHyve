import { DEMO_CLIENTS, DEMO_ORG_ID, DEMO_REVIEW_TOKEN, DEMO_USERS } from './demoUsers';

const DAY = 24 * 60 * 60 * 1000;

const ACCOUNTS = {
  tidal: { fb: 'Tidal Coffee', ig: 'tidalcoffee' },
  fern: { fb: 'Fern and Form Pilates', ig: 'fernandform' },
  clay: { fb: 'Clay House', ig: 'clayhouse.shop' },
};

/* client, name, caption, pictures, days from today, time, state, extra */
const POSTS = [
  ['tidal', 'Slow mornings quote', 'Slow mornings, strong coffee. What are you reading with yours this week?', ['tidal-quote'], -16, '08:00', 'published'],
  ['clay', 'Glaze colours', 'Nine glazes, one kiln. Which one belongs on your shelf?', ['clay-glaze'], -14, '12:00', 'published'],
  ['fern', 'Breathe', 'Four counts in, six counts out. Save this for your next long meeting.', ['fern-breathe'], -13, '07:00', 'published'],
  ['tidal', 'New beans', 'The new house beans are in. Notes of cocoa and orange peel, roasted twenty minutes away.', ['tidal-beans', 'tidal-cup'], -10, '09:00', 'published'],
  ['clay', 'Dinner plates', 'Hand-thrown plates, back in charcoal and mustard. Sets of four.', ['clay-plates'], -8, '17:00', 'published'],
  ['fern', 'Mat reminder', 'No mat? No problem. Borrow one of ours and pay nothing.', ['fern-mat'], -6, '07:30', 'published'],
  ['tidal', 'Morning bake', 'Out of the oven at five, gone by nine. Set an alarm.', ['tidal-pastry'], -4, '07:00', 'published'],
  ['clay', 'Stacked bowls', 'A bowl for soup, a bowl for keys, a bowl for no reason at all.', ['clay-bowls'], -3, '12:00', 'published'],
  ['fern', 'Bring a friend', 'Bring a friend free to your first class of the month.', ['fern-offer'], -1, '08:00', 'failed'],
  ['tidal', 'Flat white hour', 'Two to four, every weekday. Flat whites are on the quiet side of the bar.', ['tidal-cup'], 0, '18:00', 'scheduled'],
  ['fern', 'Weekly timetable', 'This week at the studio. Tap the link in our bio to save your spot.', ['fern-timetable'], 1, '07:00', 'scheduled'],
  ['clay', 'Workshop seats', 'Six wheels, six seats, one Sunday afternoon. Learn to throw your first bowl with us.\n\n#pottery #workshop', ['clay-workshop'], 1, '12:00', 'review'],
  ['tidal', 'Iced season', 'Iced season starts now. Oat milk is on us until Friday.', ['tidal-iced'], 2, '10:00', 'review'],
  ['fern', 'Sunrise class', 'The studio is quiet, the light is good, and there is tea after. Sunrise class, Saturdays at six.', ['fern-sun'], 3, '06:30', 'scheduled'],
  ['clay', 'Seconds sale', 'Small flaws, half the price. Seconds sale this Saturday, ten to four.', ['clay-sale'], 3, '17:00', 'changes'],
  ['tidal', 'Late hours', 'Open late all summer. Fridays and Saturdays until ten.', ['tidal-hours'], 4, '16:00', 'scheduled'],
  ['clay', 'New vases', 'Three sizes, three colours. Pick a family.', ['clay-vases', 'clay-glaze', 'clay-plates'], 5, '12:00', 'scheduled'],
  ['fern', 'Spring leaves', 'New season, new stretch. Our spring timetable is live.', ['fern-leaves'], 6, '08:00', 'approved'],
  ['tidal', 'Barista questions', 'Ask our barista anything. Best question gets a week of coffee.', ['tidal-quote'], 7, '09:00', 'review'],
  ['clay', 'Glaze vote', 'We are mixing one new glaze this month. Vote in the comments: moss or plum?', ['clay-glaze'], 8, '18:00', 'draft'],
  ['tidal', 'Bean subscription', 'Fresh beans at your door every second Tuesday. Pause whenever you like.', ['tidal-beans'], 9, '09:00', 'approved'],
  ['fern', 'Teacher spotlight', 'Meet the person who makes a one-hour plank feel short.', [], 10, '08:00', 'draft'],
  ['tidal', 'Croissant collab', 'Something flaky is coming.', ['tidal-pastry'], 12, '07:00', 'scheduled'],
  ['clay', 'Gift wrapping', 'Every order in the next two weeks comes wrapped in handmade paper.', ['clay-vases'], 14, '12:00', 'draft'],
  ['fern', 'Slow Sunday', 'A longer class for a shorter to-do list.', ['fern-breathe'], 15, '09:00', 'scheduled'],
  // Last month, for the results page.
  ['tidal', 'Rainy day cocoa', 'It is raining. We have cocoa. You know the way.', ['tidal-cup'], -45, '15:00', 'published'],
  ['clay', 'Kiln opening', 'Forty hours of waiting, one minute of opening the door.', ['clay-vases'], -42, '12:00', 'published'],
  ['fern', 'Five minute stretch', 'Five minutes, one towel, no excuses.', ['fern-mat'], -40, '07:00', 'published'],
  ['tidal', 'Barista favourites', 'We asked behind the bar. Three out of four said cortado.', ['tidal-beans'], -36, '09:00', 'published'],
  ['clay', 'Mug shapes', 'Round, tall or stubborn. Which mug are you?', ['clay-bowls'], -34, '17:00', 'published'],
];

const STATE = {
  published: ['published', 'approved'],
  failed: ['failed', 'approved'],
  scheduled: ['scheduled', 'approved'],
  approved: ['draft', 'approved'],
  review: ['draft', 'pending'],
  changes: ['draft', 'changes_requested'],
  draft: ['draft', 'draft'],
};

/** Sample workspace: one agency, three clients, posts spread around today. */
export function buildDemoDb() {
  const now = Date.now();
  const iso = (offset = 0) => new Date(now + offset).toISOString();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const id = (group, n) => `5d3e${group}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const { owner, editor, client, guest } = DEMO_USERS;
  const clientKeys = Object.keys(DEMO_CLIENTS);

  const db = {
    seeded_at: now,
    organizations: [{
      id: DEMO_ORG_ID, name: 'Northlight Studio', owner_id: owner.id, plan: 'pro', subscription_status: 'active',
      require_approval_before_publish: true, default_timezone: timeZone, default_locale: 'en-US', created_at: iso(-300 * DAY),
    }],
    workspaces: [{ id: DEMO_ORG_ID, name: 'Northlight Studio', owner_id: owner.id, created_at: iso(-300 * DAY) }],
    organization_members: [
      { id: id('0010', 1), organization_id: DEMO_ORG_ID, user_id: owner.id, role: 'owner', created_at: iso(-300 * DAY) },
      { id: id('0010', 2), organization_id: DEMO_ORG_ID, user_id: editor.id, role: 'editor', created_at: iso(-200 * DAY) },
    ],
    profiles: Object.values(DEMO_USERS).map((person) => ({
      id: person.id, email: person.email, full_name: person.name, must_change_password: false, in_app_notifications_enabled: true,
    })),
    clients: [
      ['tidal', 'Tidal Coffee'], ['fern', 'Fern and Form'], ['clay', 'Clay House'],
    ].map(([key, name]) => ({
      id: DEMO_CLIENTS[key], organization_id: DEMO_ORG_ID, name, slug: key, default_timezone: timeZone, created_at: iso(-200 * DAY), settings: {},
    })),
    client_members: [
      { id: id('0011', 1), client_id: DEMO_CLIENTS.tidal, user_id: client.id, role: 'creatives_qa', created_at: iso(-90 * DAY) },
      { id: id('0011', 2), client_id: DEMO_CLIENTS.fern, user_id: guest.id, role: 'guest', created_at: iso(-60 * DAY) },
    ],
    client_invites: [], organization_invites: [], manager_client_assignments: [], platform_admins: [],
    workspace_meta_sessions: [{
      id: id('0012', 1), workspace_id: DEMO_ORG_ID, kind: 'login', meta_user_id: 'demo', meta_user_name: owner.name, connection_status: 'connected',
      token_expires_at: iso(52 * DAY), updated_at: iso(-DAY), last_checked_at: iso(-DAY), granted_scopes: [], last_refresh_error: null,
    }],
    canva_connections: [{ id: id('0013', 1), workspace_id: DEMO_ORG_ID, client_id: DEMO_CLIENTS.tidal, token_expires_at: iso(DAY), created_at: iso(-90 * DAY) }],
    social_accounts: [], client_social_account_assignments: [],
    posts: [], post_media: [], post_targets: [], post_results: [], client_reports: [], post_comments: [], post_activity: [], review_links: [], review_link_posts: [], hashtag_sets: [], publish_jobs: [],
    user_notifications: [], user_notification_reads: [], workspace_events: [], short_links: [],
  };

  clientKeys.forEach((key, i) => {
    ['facebook', 'instagram'].forEach((platform, j) => {
      const accountId = id('0014', i * 2 + j + 1);
      db.social_accounts.push({
        id: accountId, workspace_id: DEMO_ORG_ID, platform, external_id: `demo-${key}-${platform}`, page_id: `demo-page-${key}`,
        name: ACCOUNTS[key].fb, username: platform === 'instagram' ? ACCOUNTS[key].ig : null,
        meta_session_id: id('0012', 1), token_expires_at: null, profile_picture_url: null, created_at: iso(-90 * DAY),
      });
      db.client_social_account_assignments.push({
        id: id('0015', i * 2 + j + 1), social_account_id: accountId, client_id: DEMO_CLIENTS[key], platform, is_primary: true,
      });
    });
  });

  POSTS.forEach(([key, name, caption, pictures, dayOffset, time, state], index) => {
    const n = index + 1;
    const [hours, minutes] = time.split(':').map(Number);
    const when = new Date(now);
    when.setDate(when.getDate() + dayOffset);
    when.setHours(hours, minutes, 0, 0);
    if (dayOffset === 0 && when.getTime() < now + 30 * 60000) when.setTime(now + 90 * 60000);
    const at = when.toISOString();
    const [status, approval] = STATE[state];
    const postId = id('0020', n);
    const slot = clientKeys.indexOf(key) * 2;
    const created = iso(Math.min(-DAY, (dayOffset - 6) * DAY));

    db.posts.push({
      id: postId, workspace_id: DEMO_ORG_ID, client_id: DEMO_CLIENTS[key], internal_name: name, caption, label: null, first_comment: null,
      platform_overrides: {}, status, approval_status: approval, publish_facebook: true, publish_instagram: pictures.length > 0,
      facebook_account_id: id('0014', slot + 1), instagram_account_id: id('0014', slot + 2), schedule_timezone: timeZone,
      scheduled_at: at, published_at: state === 'published' ? at : null, created_by: editor.id, assigned_to: null,
      error_message: state === 'failed' ? 'Facebook asked for a new login before this page can publish.' : null,
      created_at: created, updated_at: iso(-n * 3600000),
    });
    pictures.forEach((picture, order) => db.post_media.push({
      id: id('0021', n * 10 + order), post_id: postId, source: 'canva', storage_path: null, public_url: `/demo/${picture}.svg`,
      mime_type: 'image/svg+xml', sort_order: order, created_at: created,
    }));
    if (['published', 'failed', 'scheduled'].includes(state)) {
      ['facebook', 'instagram'].forEach((platform, j) => db.post_targets.push({
        id: id('0022', n * 10 + j), post_id: postId, platform, social_account_id: id('0014', slot + j + 1),
        status: state === 'failed' && platform === 'instagram' ? 'published' : state === 'scheduled' ? 'pending' : state,
        error_message: state === 'failed' && platform === 'facebook' ? 'Facebook asked for a new login.' : null,
        permalink: null, published_at: state === 'published' ? at : null,
      }));
    }
    if (state === 'published') {
      ['facebook', 'instagram'].forEach((platform, j) => {
        const reach = Math.round((platform === 'instagram' ? 620 : 380) * (1 + ((n * 7) % 11) / 4) * (dayOffset < -30 ? 0.8 : 1));
        db.post_results.push({
          id: id('0028', n * 10 + j), post_target_id: id('0022', n * 10 + j), post_id: postId, platform, reach, views: Math.round(reach * 1.4),
          likes: Math.round(reach * (0.05 + ((n * 3) % 5) / 100)), comments: Math.round(reach * 0.006) + (n % 4), shares: n % 5, saves: j ? n % 7 : null,
          permalink: null, problem: null, fetched_at: iso(-3600000),
        });
      });
    }
    db.post_activity.push({ id: id('0023', n * 10), post_id: postId, user_id: editor.id, action: 'created', detail: 'Post created', created_at: created });
    if (approval === 'pending') {
      db.post_activity.push({ id: id('0023', n * 10 + 1), post_id: postId, user_id: editor.id, action: 'approval', detail: 'Submitted for review', created_at: iso(-n * 3600000) });
    }
    if (state === 'changes') {
      db.post_comments.push(
        { id: id('0024', 1), post_id: postId, user_id: owner.id, body: 'Can we say which Saturday? People will ask.', visibility: 'client', created_at: iso(-5 * 3600000) },
        { id: id('0024', 2), post_id: postId, user_id: editor.id, body: 'Waiting for the shop to confirm the date.', visibility: 'internal', created_at: iso(-3 * 3600000) },
      );
    }
  });

  // A link the client got yesterday, with every Tidal Coffee post that waits for an answer.
  db.review_links.push({
    id: id('0026', 1), client_id: DEMO_CLIENTS.tidal, token: DEMO_REVIEW_TOKEN, note: null, revoked_at: null, last_opened_at: iso(-4 * 3600000),
    expires_at: iso(29 * DAY), created_by: editor.id, created_at: iso(-DAY),
  });
  db.posts.filter((post) => post.client_id === DEMO_CLIENTS.tidal && post.approval_status === 'pending').forEach((post, i) => {
    db.review_link_posts.push({ id: id('0027', i + 1), review_link_id: id('0026', 1), post_id: post.id });
  });

  const notify = (n, person, event, title, body, link, hoursAgo) => db.user_notifications.push({
    id: id('0025', n), user_id: person.id, type: 'workflow', event, title, body, href: link, read_at: null, created_at: iso(-hoursAgo * 3600000),
  });
  notify(1, owner, 'publish_failed', 'A post did not go out', 'Bring a friend, for Fern and Form', `/app/posts/${id('0020', 9)}`, 20);
  notify(2, owner, 'submitted_for_review', 'Ready for your review', 'Workshop seats, for Clay House', `/app/posts/${id('0020', 12)}`, 6);
  return db;
}
