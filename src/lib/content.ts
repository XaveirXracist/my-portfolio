/**
 * All portfolio copy lives here so it can be edited in one place.
 * Everything below comes from the original Figma file ("portfolio desin.fig").
 * Fields marked `TODO` are editable placeholders where the design had no data.
 */

export const profile = {
  firstName: "Lucky",
  lastName: "Sain",
  handle: "xaveirr",
  role: "Multidisciplinary Creator",
  roles: ["designer", "vibe coder", "creator", "video editor"],
  /** Shown in the top bar of every Figma frame */
  email: "sainluckyyyy@gmail.com",
  /** Shown in the Figma contact frame */
  contactEmail: "xaveirr03@gmail.com",
  intro:
    "I'm a multidisciplinary creator passionate about business, technology, design and innovation. I enjoy building digital products, exploring AI and turning creative ideas into reality.",
  facts: [
    "designer, video editor, vibe coder",
    "4+ months of experience",
    "highly skilled in video editing",
    "i love exploring, especially my career",
  ],
  tools: ["Figma", "Premiere Pro", "After Effects", "Claude", "Antigravity"],
};

export type SocialLink = {
  label: string;
  handle: string;
  href?: string;
  copyValue?: string;
};

export const socials: SocialLink[] = [
  {
    label: "github",
    handle: "@XaveirXracist",
    href: "https://github.com/XaveirXracist",
  },
  {
    label: "instagram",
    handle: "@xav.eirrr",
    href: "https://instagram.com/xav.eirrr",
  },
  {
    label: "discord",
    handle: "myth.9444",
    copyValue: "myth.9444",
  },
];

export type Project = {
  index: string;
  title: string;
  category: string;
  description: string;
  tools: string[];
  image: string;
  imageAlt: string;
  /** "landscape" screenshots fill the frame, "portrait" edits are framed like a phone/poster */
  orientation: "landscape" | "portrait";
  /** Optional live link — left empty where the Figma had none */
  href?: string;
  accent: string;
};

export const projects: Project[] = [
  {
    index: "01",
    title: "chatbot",
    category: "low-code platform",
    description:
      "xav.ai — a personal AI chatbot space. Think, create, explore: one calm prompt box and a few starter ideas.",
    tools: ["info chatbot", "groq", "vite", "figma"],
    image: "/images/work/xav-ai-chatbot.jpg",
    imageAlt: "xav.ai personal AI chatbot landing screen with a prompt input",
    orientation: "landscape",
    href: "https://xav-ai-perosnal.vercel.app",
    accent: "#7b6cff",
  },
  {
    index: "02",
    title: "vibe coded website",
    category: "e-commerce",
    description:
      "Classic Comfort Interior & Design — a moody, gold-accented site for an interior studio. Spaces. Elegance. Comfort.",
    tools: ["claude", "node js", "git"],
    image: "/images/work/classic-comfort-website.jpg",
    imageAlt: "Classic Comfort Interior & Design website hero reading Spaces, Elegance, Comfort",
    orientation: "landscape",
    href: "https://classic-comfort-interior-design.netlify.app",
    accent: "#d4a73a",
  },
  {
    index: "03",
    title: "video editing",
    category: "personal video editor",
    description:
      "\u201Cbe AUTHENTIC.\u201D — a threshold-style motion edit mixing collage, bold type and pop colour.",
    tools: ["premiere pro", "after effects"],
    image: "/images/work/be-authentic-edit.jpg",
    imageAlt: "Threshold collage video frame with the words be AUTHENTIC and YOLO",
    orientation: "portrait",
    accent: "#e5373a",
  },
  {
    index: "04",
    title: "life os",
    category: "personal productivity web app",
    description:
      "Life OS — a calm, local-first personal space built from my own Figma design. Daily tasks, synchronized calendar, progress tracker, 9 PM journal, offline IndexedDB storage and interactive companions.",
    tools: ["react", "typescript", "indexeddb", "figma", "vite"],
    image: "/images/work/life-os-app.jpg",
    imageAlt: "Life OS personal web app home dashboard in warm espresso and cream tones",
    orientation: "landscape",
    href: "https://life-os-xaveirr.vercel.app",
    accent: "#c9b486",
  },
];

export type Milestone = {
  id: string;
  months: string;
  title: string;
  note: string;
  kind: "ai" | "video" | "design" | "mystery";
};

export const journey: Milestone[] = [
  {
    id: "ai",
    months: "August – September",
    title: "AI Vibe Coding",
    note: "prompting, shipping, breaking things on purpose",
    kind: "ai",
  },
  {
    id: "video",
    months: "September – October",
    title: "Video Editing",
    note: "cuts, rhythm, threshold edits & motion",
    kind: "video",
  },
  {
    id: "design",
    months: "October – November",
    title: "Figma & UI/UX Design",
    note: "frames, type, systems, this very portfolio",
    kind: "design",
  },
  {
    id: "next",
    months: "December – Present",
    title: "Currently Exploring Something New",
    note: "chapter unlocked · loading…",
    kind: "mystery",
  },
];
