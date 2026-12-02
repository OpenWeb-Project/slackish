import type { Attachment, Channel, ChapterId, HuiEvent, ID, Message, Reaction, SectionId, User } from './types';

export const SECTIONS: { id: SectionId; label: string; reo: string }[] = [
  { id: 'start', label: 'Start here', reo: 'Tīmatanga' },
  { id: 'community', label: 'Community', reo: 'Hapori' },
  { id: 'craft', label: 'Craft', reo: 'Pūkenga' },
  { id: 'chapters', label: 'Chapters', reo: 'Ngā rohe' },
  { id: 'careers', label: 'Careers', reo: 'Mahi' },
  { id: 'events', label: 'Events', reo: 'Hui' },
];

const MIN = 60000;

export function seedData() {
  const now = Date.now();
  const d = (daysAgo: number, hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    const t = new Date(now);
    t.setDate(t.getDate() - daysAgo);
    t.setHours(h, m, 0, 0);
    return t.getTime();
  };
  const m = (minsAgo: number) => now - minsAgo * MIN;
  const inDays = (days: number, hm: string) => d(-days, hm);

  // ---------- people ----------
  const users: Record<ID, User> = {};
  const person = (
    id: ID,
    name: string,
    title: string,
    org: string,
    chapter: ChapterId,
    color: string,
    extra: Partial<User> = {},
  ) => {
    users[id] = {
      id,
      handle: id,
      name,
      title,
      org,
      chapter,
      color,
      presence: 'active',
      role: 'member',
      crafts: [],
      joined: '2024',
      ...extra,
    };
  };

  person('me', 'You', 'Product person', '', 'akl', '#0b6b5d', { handle: 'you', joined: '2026', crafts: ['AI product'] });
  person('aroha', 'Aroha Ngata', 'Head of Product', 'Kōwhai Health', 'akl', '#b4472f', {
    role: 'organiser',
    pronouns: 'she/her',
    crafts: ['Leadership', 'Health', 'Strategy'],
    mentoring: 'offering',
    joined: '2019',
    status: { emoji: '🗓️', text: 'Conference planning' },
    bio: 'Community lead for Product Aotearoa. Ten years in health tech. Believes most roadmap problems are trust problems.',
  });
  person('tom', 'Tom Whitaker', 'Senior Product Manager', 'Tūī Energy', 'wlg', '#2d6cb5', {
    role: 'organiser',
    pronouns: 'he/him',
    crafts: ['Climate and energy', 'Discovery', 'B2B SaaS'],
    joined: '2020',
    bio: 'Runs the Pōneke chapter. Energy sector PM. Will talk about demand flexibility until asked to stop.',
  });
  person('hemi', 'Hemi Parata', 'Chief Product Officer', 'Ridgeline', 'chc', '#3f7d4e', {
    role: 'organiser',
    pronouns: 'he/him',
    crafts: ['Leadership', 'Strategy', 'B2B SaaS'],
    mentoring: 'offering',
    joined: '2019',
    bio: 'Ōtautahi chapter lead. CPO at Ridgeline. Collects strategy one-pagers the way other people collect vinyl.',
  });
  person('mei', 'Mei Lin Chen', 'Product Lead', 'Harbourline', 'akl', '#8a4fb0', {
    pronouns: 'she/her',
    crafts: ['Design', 'Discovery', 'Marketplaces'],
    joined: '2021',
    status: { emoji: '🎧', text: 'Deep mahi until 2' },
    bio: 'Designer turned product lead. Now / next / later evangelist.',
  });
  person('sione', 'Sione Tuala', 'Group Product Manager', 'Paystream', 'akl', '#c17a12', {
    role: 'volunteer',
    pronouns: 'he/him',
    crafts: ['Fintech', 'Leadership', 'Growth'],
    mentoring: 'offering',
    joined: '2020',
    bio: 'Group PM for payments. Tāmaki hui host. Brings the good pens.',
  });
  person('priya', 'Priya Raman', 'Principal PM, AI', 'Lumen Labs', 'wlg', '#b03a6e', {
    pronouns: 'she/her',
    crafts: ['AI product', 'Metrics', 'B2B SaaS'],
    mentoring: 'offering',
    joined: '2021',
    bio: 'Ships LLM features and the evals that keep them honest.',
  });
  person('charlotte', 'Charlotte Dunne', 'Product Ops Lead', 'Fernway', 'wlg', '#1f8a8a', {
    role: 'volunteer',
    pronouns: 'she/her',
    crafts: ['Product ops', 'Leadership'],
    joined: '2022',
    presence: 'away',
    bio: 'Makes product teams run on time. Book club host.',
  });
  person('ravi', 'Ravi Deshmukh', 'Product Manager', 'Kererū Logistics', 'ham', '#5a6fd6', {
    pronouns: 'he/him',
    crafts: ['Marketplaces', 'Strategy'],
    mentoring: 'seeking',
    joined: '2023',
    bio: 'Logistics PM in the Waikato. Trying to start a Kirikiriroa chapter one coffee at a time.',
  });
  person('olivia', 'Olivia Fraser', 'UX Researcher', 'Tūī Energy', 'dud', '#a8553a', {
    pronouns: 'she/her',
    crafts: ['Research', 'Discovery', 'Climate and energy'],
    joined: '2022',
    bio: 'Researcher in Ōtepoti. Recruits participants on sidelines and at farmers markets.',
  });
  person('jack', 'Jack Te Whata', 'Associate Product Manager', 'Paystream', 'akl', '#2f8f5b', {
    role: 'volunteer',
    pronouns: 'he/him',
    crafts: ['Fintech', 'Growth'],
    mentoring: 'seeking',
    joined: '2025',
    bio: 'APM, one year in. Asks the questions everyone else is thinking.',
  });
  person('fatima', 'Fatima Al-Sayed', 'Product Marketing Lead', 'Harbourline', 'akl', '#c2456b', {
    pronouns: 'she/her',
    crafts: ['Growth', 'Marketplaces'],
    joined: '2023',
    presence: 'away',
    bio: 'Product marketing. Would like some dates, please.',
  });
  person('daniel', 'Daniel Kim', 'Engineering Manager', 'Lumen Labs', 'wlg', '#47648f', {
    pronouns: 'he/him',
    crafts: ['AI product', 'Metrics'],
    joined: '2022',
    status: { emoji: '☕', text: 'Kawhe break' },
    bio: 'Engineer who wandered into product conversations and stayed.',
  });
  person('anika', 'Anika Sharma', 'Product Analyst', 'Ridgeline', 'chc', '#9a6a1f', {
    pronouns: 'she/her',
    crafts: ['Metrics', 'B2B SaaS'],
    mentoring: 'seeking',
    joined: '2024',
    bio: 'Analyst. Has a system. It involves sticky dots.',
  });
  person('ben', 'Ben Carter', 'Co-founder', 'Shearwater', 'abroad', '#356d7a', {
    pronouns: 'he/him',
    crafts: ['Climate and energy', 'Strategy'],
    joined: '2021',
    presence: 'away',
    bio: 'Agritech founder based in Whakatū Nelson. Export from day one, eventually.',
  });
  person('leilani', 'Leilani Faleolo', 'Product Coach', 'Independent', 'akl', '#d0672a', {
    role: 'volunteer',
    pronouns: 'she/her',
    crafts: ['Discovery', 'Leadership', 'Research'],
    mentoring: 'offering',
    joined: '2019',
    bio: 'Independent product coach. Runs the mentoring rounds and the opportunity solution tree workshops.',
  });
  person('marcus', 'Marcus Webb', 'VP Product', 'Alpine Freight', 'chc', '#6b5b95', {
    pronouns: 'he/him',
    crafts: ['Strategy', 'Leadership', 'Marketplaces'],
    mentoring: 'offering',
    joined: '2020',
    presence: 'dnd',
    status: { emoji: '🏖️', text: 'On leave until Monday' },
    bio: 'VP Product in freight. Learned about Kiwi politeness the hard way.',
  });
  person('zoe', 'Zoe Mitchell', 'Junior Product Manager', 'Fernway', 'wlg', '#d14f8f', {
    pronouns: 'she/her',
    crafts: ['Discovery', 'Growth'],
    mentoring: 'seeking',
    joined: '2026',
    bio: 'Support to product, six months in. Trail runner, badly.',
  });
  person('wiremu', 'Wiremu Tāne', 'Service Designer', 'Te Pae Digital', 'wlg', '#2e7a6b', {
    pronouns: 'he/him',
    crafts: ['Public sector', 'Design', 'Research'],
    joined: '2026',
    bio: 'Service designer in the public sector. Services exist beyond the screen.',
  });
  person('grace', "Grace O'Connor", 'Talent Partner', 'Northbound Talent', 'akl', '#7d8a2e', {
    pronouns: 'she/her',
    crafts: ['Leadership'],
    joined: '2023',
    bio: 'Places product people. Always includes the salary band.',
  });
  person('nikhil', 'Nikhil Patel', 'Staff Product Manager', 'Paystream', 'abroad', '#3d5a80', {
    pronouns: 'he/him',
    crafts: ['Fintech', 'B2B SaaS'],
    joined: '2026',
    presence: 'away',
    bio: 'Kiwi in Sydney. Home every summer.',
  });
  person('sophie', 'Sophie Laurent', 'Head of Design', 'Kōwhai Health', 'akl', '#a05195', {
    pronouns: 'she/her',
    crafts: ['Design', 'Health', 'Research'],
    joined: '2022',
    bio: 'Design leader in health. Partner in crime to several PMs here.',
  });
  const app = (id: ID, name: string, glyph: string, color: string, bio: string) =>
    person(id, name, 'App', 'Product Aotearoa', 'akl', color, { role: 'app', glyph, bio, joined: '2023' });
  app('kaiawhina', 'Kaiāwhina', '🌿', '#0b6b5d', 'The helper for this space. Ask about hui, mahi and mentoring, or type /help.');
  app('kupu', 'Kupu o te rā', '🌅', '#c17a12', 'A te reo Māori word each weekday morning, with an example from product life.');
  app('huibot', 'Hui', '🗓️', '#2d6cb5', 'Posts new hui and reminds you the day before.');
  app('kawhebot', 'Kawhe roulette', '☕', '#7a4b2a', 'Pairs members for a coffee every fortnight.');

  const everyone = Object.keys(users).filter((u) => users[u].role !== 'app');

  // ---------- channels ----------
  const channels: Channel[] = [];
  const chan = (
    id: ID,
    name: string,
    section: SectionId,
    topic: string,
    purpose: string,
    joined: boolean,
    extra: Partial<Channel> = {},
  ) => {
    channels.push({
      id,
      kind: 'channel',
      name,
      section,
      topic,
      purpose,
      joined,
      members: everyone.filter((u, i) => u !== 'me' && (extra.members ? false : (i + id.length) % 5 !== 0)),
      createdBy: 'aroha',
      createdAt: d(700, '09:00'),
      ...extra,
    });
  };

  chan('panui', 'pānui', 'start', 'Announcements from the organisers. Reactions and threads welcome.', 'Pānui means notice. This is where organisers share news about hui, the conference and the community.', true, {
    announce: true,
    members: everyone.filter((u) => u !== 'me'),
    bookmarks: [
      { label: 'Kawa: how we look after each other', emoji: '📜', target: 'canvas' },
      { label: 'Hui calendar', emoji: '🗓️', target: 'view:hui' },
    ],
    canvas: {
      title: 'Kawa: how we look after each other',
      body: `# Kawa: how we look after each other

Kawa is the way things are done in a place. This is ours. It is short on purpose.

## Be generous
Share what you know, including the things that went badly. A question that feels basic to you is brave for someone else.

## Be kind, be direct
Disagree with the idea, not the person. If something lands badly, say so in a DM first. Assume good intent and still name the impact.

## No selling in the kōrero
Jobs go in #mahi-jobs with a salary band. Products, courses and services stay out of channels unless someone asks for a recommendation.

## What is said here stays here
Don't screenshot threads into your work chat. People are candid here because it feels safe to be.

## Look after te reo Māori
Use it, learn it, and spell it with macrons. If you're unsure, ask. Nobody here will mind.

## If something goes wrong
Message any organiser directly. Organisers read every report and follow up within two working days.`,
    },
  });
  chan('intros', 'intros', 'start', 'Say kia ora. Template in the canvas.', 'Introduce yourself to the community: what you work on, what you want help with, what you do outside mahi.', true, {
    members: everyone.filter((u) => u !== 'me'),
    bookmarks: [
      { label: 'Intro template', emoji: '📝', target: 'canvas' },
      { label: 'Whānau directory', emoji: '👥', target: 'view:whanau' },
    ],
    canvas: {
      title: 'Intro template',
      body: `# Intro template

Copy, fill in, post. Keep it short. People read the short ones.

> Kia ora! I'm *[name]*, a *[role]* at *[company]* in *[place]*.
>
> *Working on:* one sentence on the problem you're solving
> *Would love help with:* the thing you're stuck on or curious about
> *Outside mahi:* something that isn't work

## After you post
- Join your chapter channel so you hear about local hui
- Set mentoring on your profile if you're offering or seeking
- Reply to one other intro. That's how this place works.`,
    },
  });
  chan('ask', 'ask-anything', 'start', 'No question too small. Threads keep it tidy.', 'Ask the community anything about product work. Answer in threads so the next person can find it.', true);
  chan('korero', 'kōrero', 'community', 'General chat, kupu o te rā, and Wellington weather reports', 'Kōrero means conversation. The community living room.', true, { members: everyone.filter((u) => u !== 'me').concat('kupu') });
  chan('wins', 'wins', 'community', 'Shipped something? Learned something? Tell us.', 'Celebrate wins of every size.', true);
  chan('kawhe', 'kawhe-roulette', 'community', 'A random coffee pairing every fortnight', 'Opt in by joining the channel. Opt out by leaving. Pairs are posted every second Monday.', true, { members: ['aroha', 'leilani', 'jack', 'priya', 'zoe', 'marcus', 'mei', 'wiremu', 'ravi', 'fatima', 'kawhebot'] });
  chan('bookclub', 'book-club', 'community', 'November: Good Strategy Bad Strategy', 'One product-adjacent book a month. No finishing required, opinions mandatory.', false);
  chan('random', 'random', 'community', 'Non-work banter', 'Everything that isn’t product.', false);
  chan('discovery', 'craft-discovery', 'craft', 'Interviews, opportunity trees and research in a small market', 'How we learn what to build.', true);
  chan('strategy', 'craft-strategy', 'craft', 'Bets, trade-offs and what we choose not to do', 'Product strategy from a small place with big reach.', true);
  chan('ai', 'craft-ai-product', 'craft', 'Evals, cost, UX and responsibility for AI features', 'For people building products with models in them.', true);
  chan('metrics', 'craft-metrics', 'craft', 'North stars, small samples, honest dashboards', 'Measurement for product teams.', false);
  chan('growth', 'craft-growth', 'craft', 'Acquisition, activation, pricing and packaging', 'Growth work, especially when the home market is five million people.', false);
  chan('ops', 'product-ops', 'craft', 'Rituals, tooling and keeping teams unblocked', 'For product ops folk and the PMs who do it without the title.', false);
  chan('akl', 'akl-tāmaki-makaurau', 'chapters', 'Auckland chapter. Next hui is Wednesday.', 'Local kōrero and hui for Tāmaki Makaurau Auckland.', true);
  chan('wlg', 'wlg-te-whanganui-a-tara', 'chapters', 'Wellington chapter. Breakfast hui monthly.', 'Local kōrero and hui for Te Whanganui-a-Tara Wellington.', false);
  chan('chc', 'chc-ōtautahi', 'chapters', 'Christchurch chapter. Back to monthly.', 'Local kōrero and hui for Ōtautahi Christchurch.', false);
  chan('ham', 'ham-kirikiriroa', 'chapters', 'Hamilton and the Waikato. Small but growing.', 'Local kōrero and hui for Kirikiriroa Hamilton.', false);
  chan('dud', 'dud-ōtepoti', 'chapters', 'Dunedin and the deep south', 'Local kōrero and hui for Ōtepoti Dunedin.', false);
  chan('abroad', 'kiwis-abroad', 'chapters', 'For the diaspora, and anyone outside the main centres', 'Kiwi product people overseas and members without a local chapter.', false);
  chan('jobs', 'mahi-jobs', 'careers', 'Roles with salary bands. No band, no post.', 'Mahi means work. Product roles in Aotearoa, posted by members.', true, {
    bookmarks: [{ label: 'Posting rules', emoji: '📋', target: 'canvas' }],
    canvas: {
      title: 'Posting rules for mahi',
      body: `# Posting rules for mahi

## Every post needs
- The role and the company
- A salary band in NZD. No band, no post.
- Where the work happens: office, hybrid or remote
- Who to talk to. A person, not a careers page.

## Use the form
Type \`/mahi\` in the channel to post a role as a card. Cards are easier to scan and can be saved for later.

## Recruiters are welcome
Follow the same rules. One post per role, no reposts inside 30 days.`,
    },
  });
  chan('mentoring', 'mentoring', 'careers', 'Summer round is open. Set your profile.', 'Find a mentor, be a mentor. Rounds run for twelve weeks.', true);
  chan('cv', 'cv-and-portfolio-review', 'careers', 'Post it, get kind and direct feedback', 'Peer review for CVs, portfolios and case studies.', false);
  chan('conf', 'conference-2027', 'events', 'Theme: Built here, for everywhere', 'Planning and chat for the annual conference.', true, {
    bookmarks: [{ label: 'Planning notes', emoji: '🗺️', target: 'canvas' }],
    canvas: {
      title: 'Conference 2027 planning notes',
      body: `# Conference 2027 planning notes

Theme: *Built here, for everywhere*. Product craft from a small place with big reach.

## Shape of the two days
1. Day one: single track, eight talks, long breaks
2. Day two morning: workshops in small rooms
3. Day two afternoon: decided by the poll in the channel

## Open roles
- Registration desk
- Speaker wrangling
- AV buddy
- Unconference board

## Dates that matter
- Speaker submissions close at the end of this month
- Programme announced in the new year
- Early tickets go to members first`,
    },
  });
  chan('hui', 'hui-and-meetups', 'events', 'Every hui across the motu, posted by the Hui app', 'One feed for all events. RSVP from the cards or the Hui tab.', true, { members: everyone.filter((u) => u !== 'me').concat('huibot') });
  chan('cfp', 'speakers-cfp', 'events', 'Call for speakers. Closes end of month.', 'Pitch a talk, get feedback on your abstract, find a co-speaker.', false);
  chan('crew', 'volunteers-crew', 'events', 'Run sheets and logistics for people helping out', 'Private channel for volunteers running hui.', true, {
    isPrivate: true,
    members: ['aroha', 'tom', 'hemi', 'sione', 'jack', 'charlotte', 'leilani'],
  });

  const dm = (id: ID, others: ID[]) =>
    channels.push({
      id,
      kind: 'dm',
      name: '',
      section: 'community',
      topic: '',
      purpose: '',
      joined: true,
      members: ['me', ...others],
      createdBy: 'me',
      createdAt: d(10, '09:00'),
    });
  dm('dm-kaiawhina', ['kaiawhina']);
  dm('dm-aroha', ['aroha']);
  dm('dm-jack', ['jack']);
  dm('dm-leilani', ['leilani']);
  dm('dm-g1', ['mei', 'sione']);

  for (const c of channels) if (c.joined && !c.members.includes('me')) c.members.push('me');

  // ---------- events ----------
  const events: HuiEvent[] = [
    {
      id: 'e-akl',
      title: 'Product Tāmaki: discovery when your users are AI agents',
      chapter: 'akl',
      kind: 'meetup',
      start: inDays(4, '17:30'),
      durationMin: 150,
      venue: 'The Workshop, Wynyard Quarter',
      host: 'sione',
      blurb: 'Two short talks and a panel on what discovery looks like when software, not people, is clicking the buttons. Kai provided.',
      capacity: 80,
      going: ['sione', 'mei', 'jack', 'fatima', 'grace', 'leilani', 'sophie', 'aroha'],
      channelId: 'akl',
    },
    {
      id: 'e-wlg',
      title: 'Pōneke product breakfast',
      chapter: 'wlg',
      kind: 'social',
      start: inDays(6, '07:30'),
      durationMin: 60,
      venue: 'Waterfront café, Queens Wharf',
      host: 'tom',
      blurb: 'No talks, no slides. Coffee, scones and whoever turns up. Good first hui if you are new.',
      capacity: 24,
      going: ['tom', 'charlotte', 'zoe', 'wiremu', 'daniel', 'priya'],
      channelId: 'wlg',
    },
    {
      id: 'e-ama',
      title: 'Online AMA: a CPO answers what you can’t ask your own',
      chapter: 'online',
      kind: 'online',
      start: inDays(9, '12:00'),
      durationMin: 60,
      venue: 'Huddle in #hui-and-meetups',
      host: 'hemi',
      blurb: 'Hemi takes anonymous questions about promotions, politics and what executives really want from a roadmap.',
      capacity: 200,
      going: ['hemi', 'jack', 'zoe', 'ravi', 'anika', 'nikhil', 'ben', 'olivia', 'mei'],
      channelId: 'hui',
    },
    {
      id: 'e-chc',
      title: 'Ōtautahi product night: pricing teardown',
      chapter: 'chc',
      kind: 'meetup',
      start: inDays(11, '17:30'),
      durationMin: 120,
      venue: 'Riverside co-working, Oxford Terrace',
      host: 'hemi',
      blurb: 'Marcus has volunteered a real pricing page. We pull it apart in groups and put it back together better.',
      capacity: 50,
      going: ['hemi', 'marcus', 'anika', 'olivia'],
      channelId: 'chc',
    },
    {
      id: 'e-ham',
      title: 'Kirikiriroa kawhe catch-up',
      chapter: 'ham',
      kind: 'social',
      start: inDays(13, '08:00'),
      durationMin: 60,
      venue: 'Café on Victoria Street',
      host: 'ravi',
      blurb: 'The Waikato chapter is three people and a dream. Come and make it four.',
      capacity: 12,
      going: ['ravi'],
      channelId: 'ham',
    },
    {
      id: 'e-ost',
      title: 'Workshop: opportunity solution trees, hands on',
      chapter: 'akl',
      kind: 'workshop',
      start: inDays(18, '13:00'),
      durationMin: 180,
      venue: 'The Workshop, Wynyard Quarter',
      host: 'leilani',
      blurb: 'Bring a real outcome from your team. Leave with a tree you can defend and three assumptions to test next week.',
      capacity: 12,
      going: ['leilani', 'zoe', 'jack', 'mei', 'ravi', 'anika', 'olivia', 'fatima', 'sophie', 'wiremu'],
      channelId: 'akl',
    },
    {
      id: 'e-eoy',
      title: 'End of year hui: Tāmaki Makaurau',
      chapter: 'akl',
      kind: 'social',
      start: inDays(26, '17:00'),
      durationMin: 180,
      venue: 'Rooftop, Britomart',
      host: 'aroha',
      blurb: 'Lightning talks on the best thing you learned this year, then a long evening. Partners and plus ones welcome.',
      capacity: 120,
      going: ['aroha', 'sione', 'mei', 'jack', 'grace', 'fatima', 'leilani', 'sophie', 'ben'],
      channelId: 'akl',
    },
    {
      id: 'e-conf',
      title: 'Product Aotearoa Conference 2027',
      chapter: 'akl',
      kind: 'conference',
      start: inDays(118, '08:30'),
      durationMin: 60 * 33,
      venue: 'Tāmaki Makaurau. Venue announced in the new year.',
      host: 'aroha',
      blurb: 'Two days on the theme Built here, for everywhere. Single track on day one, workshops and an open afternoon on day two.',
      capacity: 600,
      going: ['aroha', 'tom', 'hemi', 'sione', 'priya', 'mei', 'charlotte', 'leilani', 'marcus', 'jack', 'zoe', 'anika'],
      channelId: 'conf',
    },
  ];

  // ---------- messages ----------
  const messages: Message[] = [];
  let n = 0;
  const rx = (spec?: string): Reaction[] =>
    spec
      ? spec.split('|').map((part) => {
          const [emoji, list] = part.split(':');
          return { emoji, users: list.split(',').map((x) => x.trim()) };
        })
      : [];
  type Reply = [ID, number, string, string?, Attachment[]?];
  const post = (
    channelId: ID,
    userId: ID,
    ts: number,
    text: string,
    o: { rx?: string; replies?: Reply[]; att?: Attachment[]; pin?: ID } = {},
  ) => {
    const id = 's' + ++n;
    messages.push({ id, channelId, userId, ts, text, reactions: rx(o.rx), attachments: o.att, pinnedBy: o.pin });
    for (const [u, t, tx, r, a] of o.replies || []) {
      messages.push({ id: 's' + ++n, channelId, userId: u, ts: t, text: tx, threadId: id, reactions: rx(r), attachments: a });
    }
    return id;
  };

  // pānui
  post(
    'panui',
    'aroha',
    d(9, '09:05'),
    "Kia ora koutou :wave:\n\nNovember's pānui, in three lines:\n- Speaker submissions for *Conference 2027* are open until the end of the month. Details in <#cfp>.\n- Chapter leads have locked in end of year hui for Tāmaki Makaurau, Te Whanganui-a-Tara and Ōtautahi. RSVP from the *Hui* tab.\n- Our kawa, how we look after each other here, lives in the canvas at the top of this channel. Two minutes to read, worth it.",
    { rx: '🙌:tom,mei,sione,priya,jack|❤️:hemi,charlotte,zoe|🥝:ben,ravi', pin: 'aroha' },
  );
  post(
    'panui',
    'hemi',
    d(6, '14:30'),
    "Ōtautahi whānau, we're back to monthly. First one is a pricing teardown night, and <@marcus> has offered up a real pricing page to pull apart. Brave.",
    { rx: '🔥:anika,marcus,olivia|🤙:tom', att: [{ type: 'event', eventId: 'e-chc' }] },
  );
  post('panui', 'tom', d(3, '10:15'), 'Quick one to help us plan the new year. Which workshop should we run first?', {
    att: [
      {
        type: 'poll',
        question: 'Which workshop should we run first in the new year?',
        options: [
          { id: 'a', text: 'Opportunity solution trees, hands on', votes: ['zoe', 'jack', 'olivia', 'leilani', 'ravi'] },
          { id: 'b', text: 'Writing evals for AI features', votes: ['priya', 'daniel', 'sione', 'nikhil', 'mei', 'ben', 'anika'] },
          { id: 'c', text: 'Pricing and packaging for a small market', votes: ['marcus', 'hemi', 'fatima', 'grace'] },
          { id: 'd', text: 'Stakeholder management without the theatre', votes: ['charlotte', 'wiremu', 'aroha'] },
        ],
      },
    ],
    replies: [
      ['priya', d(3, '10:31'), 'Voted evals, obviously biased. Happy to co-run it.'],
      ['tom', d(3, '10:40'), 'Holding you to that <@priya>.', '🤝:priya'],
    ],
  });
  post(
    'panui',
    'aroha',
    m(140),
    "Welcome to everyone who joined this week. If you haven't yet, say kia ora in <#intros>. Tell us what you're working on and what you'd like help with.\n\nAnd <@me>, great to have you here.",
    { rx: '👋:mei,jack,zoe,leilani' },
  );

  // intros
  post(
    'intros',
    'zoe',
    d(5, '11:02'),
    "Kia ora! I'm Zoe, a junior PM at Fernway in Pōneke, six months into my first product role after four years in customer support.\n\n*Working on:* our onboarding flow for small business customers\n*Would love help with:* running discovery interviews without leading the witness\n*Outside mahi:* trail running, badly",
    {
      rx: '👋:aroha,tom,charlotte,leilani',
      replies: [
        ['leilani', d(5, '11:20'), 'Welcome Zoe! Support to product is a superpower. You already know what customers really say. Flick me a DM if you want to practise interview questions.'],
        ['charlotte', d(5, '11:42'), 'Fellow Fernway human :wave: Welcome!'],
      ],
    },
  );
  post(
    'intros',
    'nikhil',
    d(3, '16:40'),
    "Kia ora from Sydney. Kiwi abroad, Staff PM at Paystream working on payouts. Joined because I miss talking to people who understand what a small market does to your roadmap. Back in Aotearoa every summer, so I'll gatecrash a hui.",
    { rx: '🤙:sione,jack|🥝:aroha,ben' },
  );
  post(
    'intros',
    'wiremu',
    d(1, '09:20'),
    "Tēnā koutou katoa. Ko Wiremu tōku ingoa. I'm a service designer at Te Pae Digital, working on making government forms less painful.\n\nHere to learn how product folk think about outcomes over outputs, and to gently remind you all that services exist beyond the screen.",
    {
      rx: '❤️:aroha,hemi,olivia,priya|👏:tom,mei',
      replies: [['olivia', d(1, '09:48'), 'Yes to services beyond the screen. Welcome, Wiremu!']],
    },
  );

  // ask-anything
  post('ask', 'jack', d(4, '13:12'), "How do you say no to a founder who keeps adding 'just one small thing' to the roadmap? Asking for a friend. The friend is me.", {
    rx: '😅:zoe,ravi,anika|💯:tom',
    replies: [
      ['sione', d(4, '13:25'), "Don't say no. Say 'yes, and here's what it bumps'. Put the trade-off on the table and let them choose. Nine times out of ten the small thing gets smaller.", '💯:jack,zoe'],
      ['leilani', d(4, '13:40'), 'What Sione said. Also ask what problem the small thing solves. Founders often have real signal buried in a bad solution.'],
      ['marcus', d(4, '14:05'), "Keep a visible 'not now' list. People relax when they can see their idea wasn't deleted."],
      ['jack', d(4, '14:30'), "This is gold. Trying the 'what does it bump' line on Monday. Ngā mihi!"],
    ],
  });
  post('ask', 'ravi', d(2, '10:48'), 'Does anyone have a product strategy one-pager template they really use? Not a 40-slide deck. One page.', {
    replies: [
      ['hemi', d(2, '11:15'), "Here's the one we use at Ridgeline. Diagnosis, guiding policy, three bets, what we're not doing. Steal freely.", '🙏:ravi,jack,zoe', [{ type: 'file', name: 'strategy-one-pager.pdf', size: '184 KB', ext: 'pdf' }]],
      ['ravi', d(2, '11:22'), 'Legend. Chur.'],
    ],
  });
  post('ask', 'anika', d(1, '15:33'), 'Stats question for the B2B folk. With about 400 active accounts, an A/B test on our pricing page would take nine months to reach significance. What do you do instead?', {
    rx: '👀:ravi,mei',
    replies: [
      ['priya', d(1, '15:50'), "Stop pretending it's an A/B test. Run it as a sequential rollout, watch leading indicators, and talk to ten of the accounts. Small-n is a research problem, not a stats problem.", '🧠:anika,daniel'],
      ['daniel', d(1, '16:02'), "Bayesian approaches help a bit, but they can't invent sample size. +1 to talking to people."],
      ['anika', d(1, '16:20'), 'That reframing helps heaps. Thank you both.'],
    ],
  });
  post('ask', 'zoe', m(55), "What's the difference between a product owner and a product manager in practice here in NZ? Job ads seem to use them interchangeably.");

  // kōrero
  post('korero', 'kupu', d(2, '08:00'), "*Kupu o te rā* :sunrise:\n\n*Mahi tahi*\nTo work together, to collaborate. Literally, to work as one.\n\n> We shipped it through mahi tahi between product, design and support.", { rx: '🙌:aroha,wiremu,zoe' });
  post('korero', 'tom', d(2, '08:41'), 'Wellington has delivered four seasons before 9am again. Remote day it is. :wind:', {
    rx: '😂:charlotte,zoe,wiremu,daniel',
    replies: [['charlotte', d(2, '08:55'), 'The ferry is cancelled, the bus is sideways, and I have never felt more alive.', '😂:tom,priya']],
  });
  post('korero', 'kupu', d(1, '08:00'), "*Kupu o te rā* :sunrise:\n\n*Kaupapa*\nTopic, purpose, initiative. The reason a piece of work exists.\n\n> Before we talk solutions, what's the kaupapa?", { rx: '❤️:hemi,leilani' });
  post('korero', 'mei', d(1, '12:25'), "Hot take from this morning's roadmap review: a roadmap with dates on every item isn't a roadmap. It's a project plan with better fonts.", {
    rx: '🔥:sione,priya,jack,marcus|👀:fatima',
    replies: [
      ['fatima', d(1, '12:33'), "As someone in product marketing: I'd still like *some* dates, please and thank you."],
      ['mei', d(1, '12:41'), "Fair. Now, next, later, with dates on 'now' only. Deal?"],
      ['fatima', d(1, '12:44'), 'Deal :handshake:'],
    ],
  });
  post('korero', 'kupu', m(200), "*Kupu o te rā* :sunrise:\n\n*Whakaaro*\nThought, idea, opinion.\n\n> Keen to hear your whakaaro on the draft before Friday.", { rx: '🌿:aroha,tom' });
  post('korero', 'sione', m(42), 'Anyone else heading to the Tāmaki hui on Wednesday? Thinking of grabbing kai beforehand near Wynyard.', { rx: '🙋:mei,grace' });
  post('korero', 'jack', m(30), "Keen! <@me> you should come along. It's a good crew for a first one.");

  // wins
  post('wins', 'priya', d(4, '17:05'), 'We shipped our first AI feature to 100% of customers today. Eight months, three rewrites of the eval suite, one very patient legal team. :ship-it:', {
    rx: '🚀:aroha,tom,mei,sione,daniel,nikhil|🎉:zoe,jack,anika|🙌:hemi',
    replies: [
      ['daniel', d(4, '17:12'), 'Proud of this team. The evals were the real product.'],
      ['aroha', d(4, '17:30'), 'Huge. Would you talk about the eval journey at a hui?'],
    ],
  });
  post('wins', 'zoe', d(2, '16:20'), 'Small win: ran my first five customer interviews solo this week and only asked two leading questions. Progress!', { rx: '👏:leilani,charlotte,olivia,aroha|💪:jack' });
  post('wins', 'ben', m(310), 'Shearwater just signed our first customer outside Aotearoa. A vineyard in South Australia. Export from day one is real, even if day one took two years.', { rx: '🥂:marcus,hemi,nikhil|🎉:aroha,sione' });

  // craft-discovery
  post('discovery', 'olivia', d(6, '10:10'), 'Recruiting question. In a market this small, how do you avoid interviewing the same twelve customers until they block your number?', {
    rx: '😂:mei,jack',
    replies: [
      ['wiremu', d(6, '10:24'), 'Go where they already are. Industry meetups, community Facebook groups, the sideline at Saturday sport. Aotearoa is two degrees of separation. Use it.'],
      ['mei', d(6, '10:51'), "We keep a 'last contacted' date on every account and a 90 day cool-off. Sales hated it for a week and then loved it."],
      ['me', d(5, '09:15'), "We ask every interviewee for one referral at the end. About a third come through, and they're usually less rehearsed than our regulars."],
      ['olivia', d(5, '09:40'), 'A cool-off register and a referral ask. Two simple fixes. Adding both today.'],
      ['olivia', m(88), '<@me> tried your referral ask on two calls today. Both gave me a name. Tū meke!', '🙌:mei'],
    ],
  });
  post('discovery', 'leilani', d(3, '14:02'), "Sharing the opportunity solution tree we built in last month's workshop. It's messy on purpose. The point is the conversation, not the artefact.", {
    rx: '💡:zoe,jack,ravi|🙏:olivia',
    att: [{ type: 'image', name: 'ost-workshop-board.png', art: 'tree' }],
    replies: [['zoe', d(3, '14:20'), "This is the first one I've seen that looks like real work and not a textbook diagram. Thank you!"]],
  });
  post('discovery', 'jack', d(1, '11:30'), 'Is it still discovery if the CEO already announced the feature at a conference? :upside_down:', {
    rx: '😂:sione,mei,priya,zoe,olivia',
    replies: [
      ['sione', d(1, '11:38'), "That's called validation theatre, and we've all bought tickets."],
      ['priya', d(1, '11:52'), "Discover the *how* and the *for whom*. There's always something left to learn, even when the what is locked."],
    ],
  });
  post('discovery', 'mei', m(75), 'Reading group idea: one discovery interview recording, five of us, watch it together and compare notes. Like film club but nerdier. Who is in?', { rx: '🙋:zoe,olivia,jack' });

  // craft-ai-product
  post(
    'ai',
    'priya',
    d(5, '09:45'),
    'For those shipping LLM features: how are you handling evals before launch? We ended up with three layers.\n1. A golden set of about 200 real cases, graded by humans once\n2. LLM-as-judge on every pull request, calibrated against the golden set\n3. A weekly sample of production traffic, reviewed by a PM and a domain expert\n\nLayer 3 found more than the other two combined.',
    {
      rx: '🧠:daniel,mei,nikhil|📝:zoe,ravi,jack',
      pin: 'priya',
      replies: [
        ['daniel', d(5, '10:02'), 'The trick with layer 2 is checking the judge agrees with your humans before you trust it. Ours was at 71% agreement on first pass, which is a coin flip wearing a suit.', '😂:priya,nikhil,sione'],
        ['nikhil', d(5, '10:10'), "Stealing 'coin flip wearing a suit'."],
        ['sione', d(5, '10:26'), 'How are you budgeting PM time for layer 3? That sounds expensive.'],
        ['priya', d(5, '10:41'), "Two hours a week, non-negotiable, in the calendar. It's the best discovery time I get."],
      ],
    },
  );
  post(
    'ai',
    'daniel',
    d(2, '13:50'),
    'Cost check. Our per-request cost dropped about 60% by routing easy requests to a small model and caching the system prompt. Rough router logic below.\n```\nif (intent.confidence > 0.9 && tokens < 2000) {\n  return smallModel(request)\n}\nreturn largeModel(request)\n```\nNot clever, but the boring version paid for a headcount.',
    { rx: '💸:priya,sione,marcus|🤙:ben' },
  );
  post(
    'ai',
    'wiremu',
    d(1, '10:05'),
    "A question I'd like more product people to sit with: when your AI feature is trained or grounded on data about Māori communities, who has a say in how that data is used?\n\nMāori data sovereignty isn't a compliance checkbox. It's a design input.",
    {
      rx: '❤️:aroha,hemi,priya,olivia,leilani|🙏:mei,tom',
      replies: [
        ['aroha', d(1, '10:22'), 'Thank you for raising this, Wiremu. Would you be up for leading a session on it at a hui? It deserves more than a thread.'],
        ['wiremu', d(1, '10:35'), "Āe, happy to. I'll bring some people who know far more than I do."],
      ],
    },
  );
  post('ai', 'sione', d(1, '15:10'), 'Good read on pricing AI features when your costs are variable. Seat-based pricing and token-based costs make for an awkward marriage. https://example.com/pricing-ai-features', {
    att: [
      {
        type: 'link',
        url: 'https://example.com/pricing-ai-features',
        site: 'example.com',
        title: 'Pricing AI features when your costs move',
        desc: 'Seats, credits or outcomes: a field guide for product teams whose margins change with every prompt.',
      },
    ],
    rx: '👀:priya,marcus',
  });
  post('ai', 'priya', m(18), "<@me> welcome! If you're working on anything AI-flavoured, this is the channel. What are you building at the moment?");

  // craft-strategy
  post('strategy', 'marcus', d(7, '11:20'), 'Perennial debate: is Aotearoa a great test market or a misleading one? We validated here, launched in Australia, and learned our NZ customers had been far too polite to tell us the product was confusing.', {
    rx: '😬:hemi,ben,nikhil,sione|💯:fatima',
    replies: [
      ['ben', d(7, '11:34'), "Kiwi politeness is a discovery hazard. 'Yeah nah, it's good' means stop and ask three more questions."],
      ['nikhil', d(7, '11:50'), "From the other side of the ditch: Australians will tell you. Loudly. It's refreshing and terrifying."],
      ['hemi', d(7, '12:15'), 'Great test market for *operations*. Misleading for *willingness to pay*.', '💯:marcus,ben'],
    ],
  });
  post('strategy', 'hemi', d(2, '09:30'), "Strategy one-liner test. If you can't finish this sentence, you don't have one yet:\n\n> We will win with ___ by ___, and we are choosing not to ___.", { rx: '📌:ravi,jack,zoe,anika|🔥:marcus', pin: 'hemi' });

  // akl
  post('akl', 'huibot', d(4, '12:00'), 'New hui for Tāmaki Makaurau.', { att: [{ type: 'event', eventId: 'e-akl' }] });
  post('akl', 'sione', d(3, '12:45'), "Venue is sorted for Wednesday. Doors at 5:30, kōrero from 6. There's kai, and it's not just pizza this time. I promise.", {
    rx: '🙌:mei,jack,fatima,grace|🍕:jack',
    replies: [
      ['jack', d(3, '12:51'), 'A hui without pizza. Bold. I am in.'],
      ['grace', d(3, '13:10'), "Can I bring a few job seekers along if there's room?"],
      ['sione', d(3, '13:14'), 'Always room. Bring them!'],
    ],
  });
  post('akl', 'fatima', d(1, '17:15'), "Parking near Wynyard is grim on weeknights. The ferry terminal and the Link bus are both a five minute walk. Or bike, there are racks out front.", { rx: '🚲:mei|🙏:jack,sophie' });
  post('akl', 'mei', m(120), "I've got two spare seats driving in from the Shore on Wednesday if anyone wants a lift.");

  // mahi-jobs
  post('jobs', 'grace', d(5, '09:00'), 'New role, salary band included as per the channel rules :pray:', {
    att: [{ type: 'job', role: 'Senior Product Manager, Payments', company: 'Paystream', location: 'Tāmaki Makaurau Auckland', band: '$150k to $175k', mode: 'Hybrid, 2 days in the office', blurb: 'Own the payouts roadmap for 30,000 small businesses. Reports to the Group PM.', tags: ['Fintech', 'B2B', 'Senior'] }],
    replies: [['sione', d(5, '09:20'), "This one's on my team. Happy to answer questions in DMs, no recruiter filter."]],
  });
  post('jobs', 'hemi', d(3, '10:30'), "We're hiring our first dedicated analyst.", {
    att: [{ type: 'job', role: 'Product Analyst', company: 'Ridgeline', location: 'Ōtautahi Christchurch', band: '$95k to $115k', mode: 'Hybrid', blurb: 'First analyst in a product team of nine. SQL every day and a seat at the roadmap table.', tags: ['Data', 'Mid-level'] }],
    rx: '👀:anika',
  });
  post('jobs', 'charlotte', d(1, '14:10'), 'A proper APM role, with a mentor attached. Career changers very welcome.', {
    att: [{ type: 'job', role: 'Associate Product Manager', company: 'Fernway', location: 'Te Whanganui-a-Tara Wellington', band: '$80k to $95k', mode: 'Hybrid, or remote within NZ', blurb: 'A rotation across two teams, a named mentor and a real problem to own from month three.', tags: ['Entry level', 'Mentored'] }],
    rx: '🙌:zoe,leilani,aroha|👀:jack',
  });
  post('jobs', 'ben', m(260), 'First product hire at Shearwater. Come and work with growers.', {
    att: [{ type: 'job', role: 'Founding Product Lead', company: 'Shearwater', location: 'Remote in Aotearoa', band: '$140k to $160k plus equity', mode: 'Remote', blurb: 'Agritech for vineyards. You will work directly with the founders and spend real time on site with customers.', tags: ['Startup', 'Climate', 'Lead'] }],
  });

  // mentoring
  post('mentoring', 'leilani', d(8, '10:00'), "The summer mentoring round is open. If you're *offering* or *seeking*, set it on your profile and you'll show up in the Whānau directory filter.\n\nPairs run for twelve weeks, one kōrero a fortnight.", { rx: '🙌:zoe,jack,ravi,anika|❤️:aroha', pin: 'leilani' });
  post('mentoring', 'zoe', d(2, '12:10'), "First session with my mentor yesterday and I've already rewritten my interview guide. If you're on the fence about signing up, do it.", { rx: '💪:leilani,jack' });

  // conference
  post('conf', 'aroha', d(10, '09:30'), 'Conference 2027 planning is officially under way. The theme is *Built here, for everywhere*: product craft from a small place with big reach.\n\nVolunteer, speaker and sponsor threads to follow.', { rx: '🎉:tom,hemi,sione,mei,priya,jack,zoe|🥝:ben,nikhil', pin: 'aroha' });
  post('conf', 'tom', d(6, '15:00'), "Volunteer roles we need: registration desk, speaker wrangling, AV buddy, and someone brave to run the unconference board. Reply in thread with what you're keen on.", {
    replies: [
      ['jack', d(6, '15:08'), 'Speaker wrangling please!'],
      ['zoe', d(6, '15:21'), 'Registration desk. I like meeting everyone first.'],
      ['anika', d(6, '15:40'), "I'll take the unconference board. I have a system. It involves a lot of sticky dots.", '😂:tom,zoe'],
    ],
  });
  post('conf', 'charlotte', d(2, '11:11'), 'Help us decide the shape of day two.', {
    att: [
      {
        type: 'poll',
        question: 'What should the day two afternoon be?',
        options: [
          { id: 'a', text: 'Unconference sessions', votes: ['anika', 'jack', 'mei', 'wiremu', 'olivia', 'ben'] },
          { id: 'b', text: 'Hands-on workshops', votes: ['zoe', 'leilani', 'ravi', 'priya'] },
          { id: 'c', text: 'Customer site visits', votes: ['tom', 'marcus'] },
          { id: 'd', text: 'A long lunch and a walk', votes: ['sione', 'fatima', 'daniel'] },
        ],
      },
    ],
  });

  // hui feed
  post('hui', 'huibot', d(7, '09:00'), 'New hui for Te Whanganui-a-Tara.', { att: [{ type: 'event', eventId: 'e-wlg' }] });
  post('hui', 'huibot', d(5, '09:00'), 'New online hui, open to everyone.', { att: [{ type: 'event', eventId: 'e-ama' }], rx: '👀:jack,zoe,ravi' });
  post('hui', 'huibot', d(4, '12:00'), 'New hui for Tāmaki Makaurau.', { att: [{ type: 'event', eventId: 'e-akl' }] });
  post('hui', 'huibot', d(2, '09:00'), 'New workshop. Small room, twelve seats.', { att: [{ type: 'event', eventId: 'e-ost' }], rx: '🔥:zoe,jack' });

  // kawhe roulette
  post('kawhe', 'kawhebot', d(6, '09:00'), "*Kawhe roulette, round 14* :kawhe:\n\nThis fortnight's pairs:\n- <@me> and <@leilani>\n- <@jack> and <@priya>\n- <@zoe> and <@marcus>\n- <@mei> and <@wiremu>\n- <@ravi> and <@fatima>\n\nFind 20 minutes, in person or on a huddle. No agenda needed.", { rx: '☕:leilani,jack,zoe,mei' });
  post('kawhe', 'jack', d(5, '10:12'), 'Had mine with <@priya> already. Came for a coffee, left with a reading list and an existential crisis about our eval coverage. 10 out of 10.', { rx: '😂:priya,zoe,mei' });

  // volunteers crew
  post('crew', 'tom', d(2, '18:02'), 'Run sheet for Wednesday is in the doc. <@me> are you still okay to be on the door from 5:15?', { att: [{ type: 'file', name: 'tamaki-hui-run-sheet.docx', size: '42 KB', ext: 'docx' }] });
  post('crew', 'sione', d(2, '18:30'), "I'll bring the name tags and the good pens.", { rx: '🖊️:tom' });
  post('crew', 'aroha', d(1, '08:50'), 'Thank you, crew. Reminder to grab photos, with permission, for the recap.', { rx: '🫡:jack,sione,charlotte' });

  // channels not yet joined
  post('wlg', 'huibot', d(7, '09:00'), 'New hui for Te Whanganui-a-Tara.', { att: [{ type: 'event', eventId: 'e-wlg' }] });
  post('wlg', 'tom', d(3, '08:10'), 'Breakfast hui is back at the waterfront spot. 7:30 sharp. They stop serving the good scones at 8.', { rx: '🫡:charlotte,zoe,daniel' });
  post('wlg', 'wiremu', d(1, '12:30'), 'Anyone from the public sector side coming along? Would be good to compare notes on procurement and product.');
  post('chc', 'hemi', d(6, '14:35'), "Pricing teardown night is locked in. Bring a laptop and your strongest opinions.", { att: [{ type: 'event', eventId: 'e-chc' }] });
  post('chc', 'anika', d(4, '09:05'), 'I can bring a deck of pricing page screenshots from 20 NZ SaaS companies for the warm-up.', { rx: '🔥:hemi,marcus' });
  post('ham', 'ravi', d(8, '08:30'), 'Kia ora Waikato. There are at least three of us. That is a chapter. Coffee details in the Hui tab.', { att: [{ type: 'event', eventId: 'e-ham' }] });
  post('dud', 'olivia', d(9, '10:00'), 'Ōtepoti people: is there appetite for a quarterly hui down here? React with :raised_hands: if you would come.', { rx: '🙌:ben,anika,wiremu' });
  post('abroad', 'nikhil', d(3, '17:00'), 'Sydney Kiwis: a few of us do a monthly dinner. Flick me a DM if you want in.');
  post('abroad', 'ben', d(2, '09:10'), "Not abroad, just Whakatū, but this channel's the closest thing to a local chapter. Any other top of the south people here?");
  post('metrics', 'anika', d(4, '11:00'), "North star debate: is 'weekly active teams' a real north star, or a vanity metric with a haircut?", {
    rx: '😂:daniel,priya',
    replies: [
      ['priya', d(4, '11:20'), 'Depends whether an active team is one that got value or one that logged in. Define active by the outcome and it earns the title.'],
      ['daniel', d(4, '11:31'), 'If it can go up while customers are getting less value, it is a haircut.'],
    ],
  });
  post('growth', 'fatima', d(5, '13:00'), 'What is everyone doing about pricing pages for NZ and Australia? One page in two currencies, or two pages with different packaging?');
  post('ops', 'charlotte', d(6, '09:40'), 'Ritual audit time. Which recurring product meeting would you delete tomorrow if nobody would notice?', {
    replies: [
      ['mei', d(6, '09:52'), 'The roadmap review that is really a status update.'],
      ['sione', d(6, '10:05'), 'Any meeting where the pre-read is read aloud.'],
    ],
  });
  post('bookclub', 'charlotte', d(8, '16:00'), "November's book is locked in: *Good Strategy Bad Strategy*. We meet on the last Thursday. No finishing required, opinions mandatory.", { rx: '📚:hemi,ravi,zoe,marcus' });
  post('random', 'daniel', d(2, '10:30'), 'My flat white order has become a product requirements document. :flat-white:', { rx: '😂:tom,priya,charlotte' });
  post('random', 'jack', d(1, '13:00'), 'Mince and cheese or steak and cheese. This is the only prioritisation framework that matters.', { rx: '🥧:sione,ben,tom,marcus' });
  post('cv', 'zoe', d(7, '12:00'), 'Would anyone be up for looking over my CV? I am not sure how to frame four years of support as product experience.', {
    replies: [['leilani', d(7, '12:25'), "Yes. Lead with the customer problems you spotted and what changed because you raised them. That's product work, whatever the title said."]],
  });
  post('cfp', 'aroha', d(9, '09:10'), 'Call for speakers is open. First-time speakers get a coach and a practice run. Pitch a rough idea here and we will help you shape it.', { rx: '🎤:priya,mei,sione,wiremu', pin: 'aroha' });
  post('cfp', 'mei', d(3, '13:20'), "Rough idea: 'Roadmaps are lies we agree on'. A panel, three people, zero slides. Would that fly?", { rx: '🔥:aroha,sione,jack' });

  // direct messages
  post('dm-kaiawhina', 'kaiawhina', d(1, '09:00'), "Kia ora, I'm Kaiāwhina, the helper for this space.\n\nAsk me about *hui*, *mahi*, *mentoring* or *kawa*, or type `/help` in any channel to see the commands.");
  post('dm-aroha', 'aroha', d(1, '09:02'), "Kia ora and welcome! I'm one of the community organisers. If you're not sure where to start, <#intros> and your local chapter channel are the best first stops.");
  post('dm-aroha', 'aroha', d(1, '09:03'), "We're also always after people to share what they're building at a hui. No pressure, but the door's open.");
  post('dm-jack', 'jack', d(1, '16:05'), "Hey! Saw you joined. I'm putting together a PRD for a referral feature and would love a second pair of eyes, if you've got 15 minutes this week.");
  post('dm-jack', 'me', d(1, '16:20'), 'Sure, send it through. Happy to take a look.');
  post('dm-jack', 'jack', m(25), 'Legend. Here it is. Be brutal, I can take it.', { att: [{ type: 'file', name: 'referral-prd-v2.pdf', size: '312 KB', ext: 'pdf' }] });
  post('dm-leilani', 'leilani', d(5, '11:00'), "Kia ora! Kawhe roulette paired us this round. I'm free Thursday or Friday morning if you fancy an actual coffee or a huddle.");
  post('dm-leilani', 'me', d(5, '11:30'), 'Friday morning works. Huddle at 9?');
  post('dm-leilani', 'leilani', d(5, '11:34'), 'Booked. See you then :kawhe:');
  post('dm-g1', 'mei', d(3, '13:00'), "Would the three of us want to pitch a panel for the conference? Working title: 'Roadmaps are lies we agree on'.");
  post('dm-g1', 'sione', d(3, '13:06'), "I'm in purely for the title.");
  post('dm-g1', 'me', d(3, '13:15'), 'Count me in. I can draft the abstract.');
  post('dm-g1', 'mei', d(3, '13:18'), 'Perfect. Submissions close at the end of the month.', { rx: '🫡:sione' });

  messages.sort((a, b) => a.ts - b.ts);

  return { users, channels, events, messages };
}
