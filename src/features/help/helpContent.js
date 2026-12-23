/** Help topics. The ids are used in links, so keep them. */
export const HELP_TOPICS = [
  {
    id: 'getting-started',
    title: 'Getting started',
    items: [
      { q: 'What do I do first?', steps: ['Connect your Facebook login in Settings, Facebook login.', 'Add a client on the Clients page.', 'On the client\'s page, add the Facebook page and Instagram account they post to.', 'Press New post and write something.'] },
      { q: 'Which Instagram accounts work?', a: 'Professional accounts (business or creator) that are linked to a Facebook page. Personal accounts cannot be posted to by any planning tool, because Instagram does not allow it.' },
      { q: 'How do I switch between clients?', a: 'Use the client menu at the top left. Home shows every client together. The calendar, the board and new posts follow the client you picked.' },
      { q: 'How do I find something quickly?', a: 'Press Ctrl and K (Command and K on a Mac), or the search box at the top, and type the name of a post, a client or a page.' },
      { q: 'Can I put it on my phone?', a: 'Yes. Open socialHyve in your phone\'s browser and choose Add to Home Screen. You can write, approve and move posts from there.' },
    ],
  },
  {
    id: 'composer',
    title: 'Writing posts',
    items: [
      { q: 'How do I post to Facebook and Instagram at once?', a: 'Pick both at the top of a new post. The caption and photos are shared until you open the Facebook or Instagram tab and change something just for that one.' },
      { q: 'What is the difference between Post, Reel and Story?', a: ['A Post goes in the feed. A Reel is one upright video. A Story shows for 24 hours and has no caption.', 'You choose under "Post it as", and the preview changes with it.'] },
      { q: 'How do the AI captions work?', a: ['Press "Write for me", or "Rewrite" if you already have a draft. You get three captions to pick from, and can ask for shorter, longer or new ones. Nothing changes until you pick one.', 'They follow the brand voice you wrote on the client\'s page. Always read a caption before it goes out.'] },
      { q: 'How do I use a Canva design?', a: 'Connect Canva once on the client\'s page. After that, "Add from Canva" in a post shows their designs. Canva comes with the Pro plan.' },
      { q: 'How many photos can one post have?', a: 'Up to 10. Drag them to change the order.' },
      { q: 'Can I save hashtags I use often?', a: 'Yes. Open Hashtags under the caption and save them as a set. Each client has their own sets.' },
    ],
  },
  {
    id: 'approval-queue',
    title: 'Approvals',
    items: [
      { q: 'How does a client approve posts without a login?', steps: ['On the board, press "Share with a client", or pick a few posts first.', 'Send the link you get. It holds as many posts as you like.', 'The client types their name and approves, or says what should change.', 'You get a notice for every answer.'] },
      { q: 'How long does a review link work?', a: 'For 30 days. You can switch it off sooner from the same window where you made it.' },
      { q: 'What do the columns on the board mean?', a: 'Drafts are still being written. In review is waiting for a yes from the client or a manager. Changes asked came back with a comment. Approved has a yes but no time yet. Scheduled goes out by itself.' },
      { q: 'What if the yes comes after the planned time?', a: 'The post does not go out by itself. It is marked as late, and you pick a new time or publish it right away.' },
      { q: 'Can we skip approvals?', a: 'Yes. An owner or admin can switch the rule off in Settings, Workspace.' },
    ],
  },
  {
    id: 'calendar',
    title: 'Calendar',
    items: [
      { q: 'How do I move a post?', a: 'Drag it to another day. It keeps its time. Posts that are already out cannot be moved.' },
      { q: 'Whose time zone is it?', a: 'The client\'s. You set it on the client\'s page, and every time you see for that client uses it.' },
      { q: 'Can Facebook and Instagram go out at different times?', a: 'Yes. Open the Facebook or Instagram tab in the post and give that one its own time.' },
    ],
  },
  {
    id: 'results',
    title: 'Results and reports',
    items: [
      { q: 'Where do I see how posts did?', a: 'On the Results page. Pick a month and you see reach, likes and comments for every post of that client, best first.' },
      { q: 'How do I send a client their monthly report?', steps: ['Open Results and pick the month.', 'Press "Share the report" and add a note if you like.', 'Send the link. Your client opens it without a login and can save it as a PDF.'] },
      { q: 'Why is there no reach?', a: 'Likes and comments come with every Facebook connection. Reach needs two extra permissions, read_insights and instagram_manage_insights. The Results page tells you when they are missing.' },
    ],
  },
  {
    id: 'csv-import',
    title: 'Import from a spreadsheet',
    items: [
      { q: 'How do I bring in a whole month?', steps: ['Open the calendar and choose Import.', 'Download the template and fill in a row for each post. Up to 200 rows fit in one file.', 'Upload it and check the list. Rows with a problem say what is wrong.', 'Import, then add the photos to each draft.'] },
      { q: 'Do imported posts go out by themselves?', a: 'No. They come in as drafts, so nothing is posted until you have looked at it.' },
    ],
  },
  {
    id: 'team-roles',
    title: 'People and roles',
    items: [
      { q: 'What can each role on my team do?', a: ['Editors write and plan posts for every client, and send them for approval.', 'Managers write, approve and schedule, only for the clients you give them.', 'Admins do everything, including people, billing and the Facebook login. The owner is an admin who cannot be removed.'] },
      { q: 'What can a client\'s login do?', a: ['Reviewers approve posts, ask for changes and pick times. Guests only look.', 'Both see only their own brand, and never the notes your team keeps to itself.'] },
      { q: 'How do I add somebody?', a: 'Open People and press "Add someone". If they already have an account they can start right away. Otherwise they get an invite that works for 7 days.' },
      { q: 'What happens when I remove somebody?', a: 'They can no longer open anything. The posts and comments they wrote stay.' },
    ],
  },
  {
    id: 'integrations',
    title: 'Facebook, Instagram and Canva',
    items: [
      { q: 'Why does Facebook ask me to log in again?', a: 'Facebook ends a personal login after about 90 days. We remind you 14, 7, 3 and 1 days before, and renewing keeps all your pages where they are. If all your pages are in one Meta Business portfolio, connect that instead and nobody has to log in again.' },
      { q: 'A page is missing from the list', a: 'With a personal login, log in again in Settings and tick that page in the Facebook window. With a Business portfolio, assign the page to the system user there, then choose "Read the pages again". For Instagram, check that the account is linked to its Facebook page.' },
      { q: 'A post did not go out. What now?', a: 'Open it. It says what went wrong and has a button to try again. If only one platform failed, only that one is sent again.' },
      { q: 'One Canva account holds designs for all my clients', a: 'On each client\'s page, fill in "Show designs with this in the name". The picker then opens with only that client\'s designs.' },
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications',
    items: [
      { q: 'What do I get told about?', a: 'Answers from clients, posts waiting for you, posts that failed, invites, and a Facebook login that is about to run out.' },
      { q: 'How do I turn some of them off?', a: 'In Settings, Notifications. You choose what shows in the app, what comes by email and whether this device gets pop-ups.' },
    ],
  },
  {
    id: 'billing',
    title: 'Plans and billing',
    items: [
      { q: 'How do I change my card or cancel?', a: 'In Settings, Billing. Cancelling keeps everything open until the end of the month you paid for, and deletes nothing.' },
      { q: 'What if I reach my plan\'s number of clients?', a: 'You keep everything you have. To add another client, move up a plan or delete one you no longer need.' },
    ],
  },
];
