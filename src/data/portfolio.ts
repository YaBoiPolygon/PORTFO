import {
  ChapterSpec,
  ProjectItem,
  SocialNode,
  TrailMilestone,
  VentureMission,
} from '../types';

export const PROFILE = {
  name: 'POL TG',
  handle: '@YaBoiPolygon',
  tagline: 'BUILDER · CALISTHENICS & BREAKING · ESTONIA ➔ SEOUL',
  ibTarget: 'IB Diploma (May 2027) · Math AA HL · Physics HL · Chemistry HL',
  uniTarget: 'Korea University (고려대학교) · TOPIK II Track',
  githubUrl: 'https://github.com/YaBoiPolygon',
  portalUrl: 'https://yaboipolygon.github.io/Portal/',
};

export const CHAPTERS: ChapterSpec[] = [
  { id: 'home', code: '01', title: '01 // SUMMIT JUMP', shortNav: '01 HOME', scrollT: 0.0 },
  { id: 'slope', code: '02', title: '02 // S-TURN CARVES', shortNav: '02 SLOPE', scrollT: 0.25 },
  { id: 'dash', code: '03', title: '03 // ROOF JUMP & 180° ENTRY', shortNav: '03 ROOF', scrollT: 0.50 },
  { id: 'workshop', code: '04', title: '04 // INSIDE WORKSHOP', shortNav: '04 BUILDS', scrollT: 0.67 },
  { id: 'lodge', code: '05', title: '05 // COCOA & WALL PHOTO', shortNav: '05 TABLES', scrollT: 0.80 },
  { id: 'summit', code: '06', title: '06 // GET IN TOUCH', shortNav: '06 CONTACT', scrollT: 0.96 },
];

export const TRAIL_MILESTONES: TrailMilestone[] = [
  {
    id: 'estonia-korea',
    label: 'ESTONIA ➔ SEOUL',
    title: 'IB STEM & Korea University Track',
    summary:
      'Estonia-based IB Diploma student (May 2027 Finals: Math AA HL, Physics HL, Chemistry HL) preparing TOPIK II Korean for Korea University (고려대학교).',
  },
  {
    id: 'kinetics',
    label: '@POLXGONE',
    title: 'Calisthenics & Breaking Windmills',
    summary:
      'Mastering static holds, wrist armor, and breakdance windmills via progressive biomechanical ladders at WindmillLab & @polxgone.',
  },
  {
    id: 'engineering',
    label: 'OUTBOUND + CODE',
    title: 'Interactive Web & Automation Systems',
    summary:
      'Shipping React/Three.js interactive apps, browser extensions (AI-ShortcutUI), and a 30/day automated Estonian SMB outreach engine.',
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'windmilllab',
    code: '01',
    title: 'WindmillLab',
    tagline: 'Progression Breakdance Windmill & AI Form Coach',
    category: 'AI & VISION',
    status: 'FLAGSHIP',
    liveUrl: 'https://yaboipolygon.github.io/WindmillLab/',
    repoUrl: 'https://github.com/YaBoiPolygon/WindmillLab',
    stack: ['React', 'Biomechanics Canvas', 'Vision Form Check'],
    description:
      'Injury-safe breakdance progression ladder featuring animated anatomical stickman mechanics, warmup warnings pinned under each drill header, popup set timers, and camera/video form inspection.',
    highlights: [
      'Auto-expands active tier & collapses other tiers on reload',
      'Popup practice timer auto-marks step done at final set',
      'Built from personal experience learning windmills without a coach',
    ],
  },
  {
    id: 'ai-shortcut-ui',
    code: '02',
    title: 'AI-ShortcutUI',
    tagline: 'Miro Physics Lecture Stealth AI Overlay',
    category: 'AI & VISION',
    status: 'LIVE',
    repoUrl: 'https://github.com/YaBoiPolygon/AI-ShortcutUI',
    stack: ['Browser Extension', 'JavaScript', 'Miro Helper'],
    description:
      'Clean keyboard-triggered AI assistant overlay tailored for live Physics HL lectures held on the Miro whiteboard.',
    highlights: [
      'Instant keyboard invocation without disrupting lecture flow',
      'Engineered specifically around HL Physics problem speed',
      'Clean open-source repository',
    ],
  },
  {
    id: 'llop',
    code: '03',
    title: 'LLOP Protocol',
    tagline: 'Weighted IB Tracker, Korea Track & Ventures',
    category: 'EDUCATION',
    status: 'FLAGSHIP',
    liveUrl: 'https://yaboipolygon.github.io/LLOP/',
    repoUrl: 'https://github.com/YaBoiPolygon/LLOP',
    stack: ['TypeScript', 'IB Assessment Math', 'Korea Roadmap'],
    description:
      'Personal Life & Learning Optimization Protocol with true /20 IA + external exam weighting per subject, a dedicated TOPIK II / Korea University planner, and live mission pipeline.',
    highlights: [
      'Accurate IB Internal Assessment percentage weighting',
      'Korea University (고려대학교) study timeline',
      'Unified freelance/venture operations tracker',
    ],
  },
  {
    id: 'ibfy',
    code: '04',
    title: 'IBfy',
    tagline: 'Audio-First IB Revision Player',
    category: 'EDUCATION',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/IBfy/',
    repoUrl: 'https://github.com/YaBoiPolygon/IBfy',
    stack: ['Web Audio API', 'Dark Playlist UI', 'Responsive'],
    description:
      'Streaming-inspired dark revision audio player turning transit and recovery walks into active IB topic review.',
    highlights: [
      'Zero-distraction audio player across syllabus modules',
      'Architectural foundation that inspired Album1',
      'Fast GitHub Pages hosting',
    ],
  },
  {
    id: 'album1',
    code: '05',
    title: 'Album1',
    tagline: 'Single-Release Player + Synced Lyric Deck',
    category: 'CREATIVE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/Album1/',
    repoUrl: 'https://github.com/YaBoiPolygon/Album1',
    stack: ['Audio Player', 'Synced Lyrics', 'GitHub Actions'],
    description:
      'Stripped-back single-album player removing sidebar clutter so cover artwork, playback bar, and right-side lyrics sit front and center.',
    highlights: [
      'Dedicated full-focus album canvas',
      'Right-hand synced lyrics pane',
      'Static zero-backend delivery',
    ],
  },
  {
    id: 'lvascended',
    code: '06',
    title: 'LVAscended',
    tagline: 'Gamified Athleticism & Progression Dashboard',
    category: 'SOFTWARE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/LVAscended/',
    repoUrl: 'https://github.com/YaBoiPolygon/LVAscended',
    stack: ['TypeScript', 'Progressive Tiers', 'HUD UI'],
    description:
      'Rebuilt progression web system translating consistent athletic & study streaks into structured RPG milestones.',
    highlights: [
      'End-to-end UX polish with full documentation',
      'Responsive dashboard panels',
      'Quantifies real-world discipline loops',
    ],
  },
  {
    id: 'project-docs',
    code: '07',
    title: 'ProjectDocs',
    tagline: 'Reimagined Developer & Notes Hub',
    category: 'SOFTWARE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/ProjectDocs/',
    repoUrl: 'https://github.com/YaBoiPolygon/ProjectDocs',
    stack: ['Modern Web', 'Fast Search', 'Clean UI'],
    description:
      'Ground-up rebuild replacing static legacy HTML with a sleek, navigable documentation portal.',
    highlights: [
      'Instant navigation & structured callouts',
      'Mobile drawer + crisp typography',
      'Zero bloat',
    ],
  },
  {
    id: 'project-biology',
    code: '08',
    title: 'ProjectBiology',
    tagline: 'Interactive IB Biology Syllabus Explorer',
    category: 'EDUCATION',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/ProjectBiology/',
    repoUrl: 'https://github.com/YaBoiPolygon/ProjectBiology',
    stack: ['Filter UI', 'IB Biology', 'GitHub Pages'],
    description:
      'Clean interactive navigator organizing core IB Biology topics into fast, scannable study modules.',
    highlights: [
      'HL/SL syllabus topic filtering',
      'Rapid exam revision card layout',
      'Clean responsive styling',
    ],
  },
  {
    id: 'portal',
    code: '09',
    title: 'Portal',
    tagline: 'Command Directory for Live Sites & Channels',
    category: 'SOFTWARE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/Portal/',
    repoUrl: 'https://github.com/YaBoiPolygon/Portal',
    stack: ['JavaScript', 'Search `/`', 'GitHub Pages'],
    description:
      'Master hub linking every deployed GitHub Pages website, repository, Instagram handle, and YouTube channel.',
    highlights: [
      'Keyboard `/` instant filter',
      'Tracks PORTFO, WindmillLab, Album1, LLOP & more',
      'Lightweight glassmorphic layout',
    ],
  },
  {
    id: 'the-big-three',
    code: '10',
    title: 'TheBigThree',
    tagline: 'Math AA HL · Physics HL · Chem HL Hub',
    category: 'EDUCATION',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/TheBigThree/',
    repoUrl: 'https://github.com/YaBoiPolygon/TheBigThree',
    stack: ['HTML/CSS', 'STEM Links', 'Fast Launch'],
    description:
      'Focused rapid launcher uniting Higher Level resources across Mathematics AA, Physics, and Chemistry.',
    highlights: [
      'Dedicated to the IB STEM HL triad',
      'Built for speed with zero clutter',
      'Static deployment',
    ],
  },
  {
    id: 'unfiltered-reality',
    code: '11',
    title: 'UnfilteredReality',
    tagline: 'Editorial Media Site for Unfiltered Reality YT',
    category: 'CREATIVE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/UnfilteredReality/',
    repoUrl: 'https://github.com/YaBoiPolygon/UnfilteredReality',
    stack: ['Frontend', 'Editorial UI', 'Media Brand'],
    description:
      'Editorial web presence pairing raw narrative direction with the Unfiltered Reality YouTube channel.',
    highlights: [
      'Minimal editorial typography',
      'Cross-linked into Portal',
      'Fast responsive build',
    ],
  },
  {
    id: 'sidequest-groups',
    code: '12',
    title: 'SideQuestGroups',
    tagline: 'IB Cohort Collaboration Squad Directory',
    category: 'SOFTWARE',
    status: 'LIVE',
    liveUrl: 'https://yaboipolygon.github.io/SideQuestGroups/',
    repoUrl: 'https://github.com/YaBoiPolygon/SideQuestGroups',
    stack: ['Static Web', 'Cohort Coordination', 'UI'],
    description:
      'Clean pod tracker helping student cohorts coordinate side quests and team sprints outside rigid LMS tools.',
    highlights: [
      'Clean squad card structure',
      'Built for IB peer sprints',
      'Live on GitHub Pages',
    ],
  },
];

export const VENTURES: VentureMission[] = [
  {
    id: 'estonia-outbound',
    code: 'TABLE 01 // OUTBOUND',
    title: 'Estonia SMB Web Dev Engine',
    status: 'ACTIVE',
    summary:
      'Automated daily pipeline reaching ~30 small businesses in Estonia every day. When an owner replies, I build a tailored preview website fast and sell on proven craft.',
    kpi: '30 emails / day automated',
  },
  {
    id: 'cor-cocoa',
    code: 'TABLE 02 // COR',
    title: 'COR — Pure Non-Alkalized Cocoa',
    status: 'CONCEPT',
    summary:
      'Direct-supplier functional nutrition venture crafting affordable non-alkalized cocoa pellets & bars — brewed into our lodge cocoa cup and launched through my athletic brand.',
    kpi: '100% pure un-alkalized cocoa',
  },
  {
    id: 'ig-flywheel',
    code: 'TABLE 03 // AUDIENCE',
    title: 'Personal Brand (@polxgone)',
    status: 'ACTIVE-ISH',
    summary:
      'Growing calisthenics & educational reels (~220+ followers built from daily streaks, ramping cadence back up) so future consumer launches have warm trust on day one.',
    kpi: '~220+ followers & growing',
    href: 'https://www.instagram.com/polxgone/',
    hrefLabel: 'Open @polxgone',
  },
  {
    id: 'roblox-ai',
    code: 'TABLE 04 // STUDIO',
    title: 'Roblox AI Game Lab',
    status: 'BUILDING',
    summary:
      'Accelerating Roblox game creation with AI tooling alongside high-retention TikTok marketing hooks and in-platform viral loops.',
    kpi: 'Roblox Studio + AI + TikTok',
  },
];

export const SOCIALS: SocialNode[] = [
  {
    id: 'github',
    label: 'GitHub',
    handle: '@YaBoiPolygon',
    channel: 'Source Code & Pages',
    url: 'https://github.com/YaBoiPolygon',
  },
  {
    id: 'ig-pol',
    label: 'Instagram · Athletics',
    handle: '@polxgone',
    channel: 'Calisthenics & Breaking',
    url: 'https://www.instagram.com/polxgone/',
  },
  {
    id: 'ig-stud',
    label: 'Instagram · Study',
    handle: '@studxgone',
    channel: 'IB STEM & Korea Track',
    url: 'https://www.instagram.com/studxgone/',
  },
  {
    id: 'yt-lop',
    label: 'YouTube · Main',
    handle: 'LopDaBop',
    channel: 'Builds & Videos',
    url: 'https://www.youtube.com/c/LopDaBop',
  },
  {
    id: 'yt-unf',
    label: 'YouTube · Documentary',
    handle: 'Unfiltered Reality',
    channel: 'Raw Media',
    url: 'https://www.youtube.com/c/UnfilteredReality',
  },
  {
    id: 'portal',
    label: 'Portal Hub',
    handle: 'Portal OS',
    channel: 'All Live Sites',
    url: 'https://yaboipolygon.github.io/Portal/',
  },
];
