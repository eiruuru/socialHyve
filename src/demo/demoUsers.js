/** People you can be in demo mode. Each one is a separate pretend login with its own role. */
export const DEMO_ORG_ID = '5d3e0000-0000-4000-8000-000000000001';
export const DEMO_REVIEW_TOKEN = 'demo-review-link-for-tidal-coffee';
export const DEMO_CLIENTS = {
  tidal: '5d3e0000-0000-4000-8000-0000000000c1',
  fern: '5d3e0000-0000-4000-8000-0000000000c2',
  clay: '5d3e0000-0000-4000-8000-0000000000c3',
};

export const DEMO_USERS = {
  owner: {
    id: '5d3e0000-0000-4000-8000-0000000000a1',
    email: 'jamie@demo.socialhyve.test',
    name: 'Jamie Reyes',
    label: 'Owner',
    blurb: 'Runs the workspace. Sees every client, approves posts and manages people.',
  },
  editor: {
    id: '5d3e0000-0000-4000-8000-0000000000a2',
    email: 'riley@demo.socialhyve.test',
    name: 'Riley Santos',
    label: 'Editor',
    blurb: 'Writes and plans posts, then sends them for approval.',
  },
  client: {
    id: '5d3e0000-0000-4000-8000-0000000000b1',
    email: 'morgan@tidalcoffee.test',
    name: 'Morgan Lee',
    label: 'Client, reviewer',
    blurb: 'Owns Tidal Coffee. Approves posts or asks for changes.',
  },
  guest: {
    id: '5d3e0000-0000-4000-8000-0000000000b2',
    email: 'kai@fernandform.test',
    name: 'Kai Tan',
    label: 'Client, view only',
    blurb: 'Works at Fern and Form. Looks at the calendar, changes nothing.',
  },
};
