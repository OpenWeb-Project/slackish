export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  items: [string, string][];
}

export const EMOJI: EmojiCategory[] = [
  {
    id: "aotearoa",
    label: "New Zealand",
    icon: "🥝",
    items: [
      ["🥝", "kiwi"],
      ["🤙", "chur"],
      ["🐑", "sheep"],
      ["🌿", "fern"],
      ["🏔️", "maunga mountain"],
      ["🌊", "ocean wave"],
      ["🐋", "whale"],
      ["🐧", "penguin"],
      ["🦜", "kea parrot"],
      ["🌋", "volcano"],
      ["⛵", "sailing city of sails"],
      ["🏉", "rugby"],
      ["🩴", "jandal"],
      ["☕", "flat white coffee"],
      ["🥧", "mince and cheese pie"],
      ["🍦", "hokey pokey ice cream"],
      ["🍯", "manuka honey"],
      ["🌧️", "wellington weather rain"],
      ["💨", "wind"],
      ["🌅", "sunrise first light"],
      ["🌈", "rainbow"],
      ["🛶", "canoe"],
      ["🎣", "fishing"],
      ["🏕️", "camping"],
      ["🚐", "campervan"],
      ["🇳🇿", "new zealand flag"],
    ],
  },
  {
    id: "product",
    label: "Product work",
    icon: "🚀",
    items: [
      ["🚀", "ship it launch rocket"],
      ["🚢", "shipped"],
      ["🎯", "target outcome"],
      ["🧭", "compass strategy"],
      ["🗺️", "roadmap map"],
      ["🔬", "discovery research"],
      ["🧪", "experiment test"],
      ["📊", "metrics chart"],
      ["📈", "growth up"],
      ["📉", "down churn"],
      ["💡", "idea"],
      ["🧩", "puzzle"],
      ["🔁", "iterate loop"],
      ["🪜", "ladder"],
      ["🧱", "blocker brick"],
      ["🐛", "bug"],
      ["🔥", "fire"],
      ["🧯", "extinguisher incident"],
      ["📝", "prd memo"],
      ["📌", "pin"],
      ["🗓️", "calendar event"],
      ["⏰", "deadline clock"],
      ["🤖", "robot ai"],
      ["✨", "sparkles"],
      ["🧠", "brain"],
      ["💸", "money pricing"],
      ["🤝", "handshake deal"],
      ["🏗️", "building"],
      ["🔐", "security lock"],
      ["🎤", "speaker mic"],
    ],
  },
  {
    id: "smileys",
    label: "Smileys and people",
    icon: "😀",
    items: [
      ["😀", "grinning"],
      ["😃", "smiley"],
      ["😄", "smile"],
      ["😁", "grin"],
      ["😆", "laughing"],
      ["😅", "sweat smile"],
      ["😂", "joy"],
      ["🤣", "rofl"],
      ["🙂", "slight smile"],
      ["🙃", "upside down"],
      ["😉", "wink"],
      ["😊", "blush"],
      ["😍", "heart eyes"],
      ["🤩", "star struck"],
      ["😎", "sunglasses"],
      ["🤓", "nerd"],
      ["🤔", "thinking"],
      ["🫡", "salute"],
      ["🤨", "raised eyebrow"],
      ["😐", "neutral"],
      ["😬", "grimacing"],
      ["🙄", "eye roll"],
      ["😴", "sleeping"],
      ["😮", "open mouth"],
      ["😢", "cry"],
      ["😭", "sob"],
      ["😤", "triumph"],
      ["🤯", "mind blown"],
      ["🥳", "party"],
      ["🥲", "smiling tear"],
      ["🫠", "melting"],
      ["😇", "innocent"],
      ["🤗", "hug"],
      ["🫶", "heart hands"],
      ["👋", "wave hello"],
      ["👍", "thumbs up ka pai"],
      ["👎", "thumbs down"],
      ["👏", "clap"],
      ["🙌", "raised hands"],
      ["🙏", "pray thanks nga mihi"],
      ["💪", "muscle tu meke"],
      ["👀", "eyes"],
      ["🤞", "fingers crossed"],
      ["✌️", "peace"],
      ["🤝", "handshake"],
      ["✍️", "writing"],
      ["🧑‍💻", "technologist"],
      ["🧑‍🏫", "teacher"],
      ["🙋", "raising hand"],
      ["🤷", "shrug"],
      ["🤦", "facepalm"],
      ["💁", "tipping hand"],
    ],
  },
  {
    id: "symbols",
    label: "Symbols",
    icon: "❤️",
    items: [
      ["❤️", "heart love"],
      ["🧡", "orange heart"],
      ["💛", "yellow heart"],
      ["💚", "green heart"],
      ["💙", "blue heart"],
      ["💜", "purple heart"],
      ["🖤", "black heart"],
      ["💯", "hundred"],
      ["✅", "check done"],
      ["☑️", "ballot check"],
      ["❌", "cross"],
      ["❓", "question"],
      ["❗", "exclamation"],
      ["⚠️", "warning"],
      ["🚫", "no"],
      ["➕", "plus"],
      ["➖", "minus"],
      ["⭐", "star"],
      ["🌟", "glowing star"],
      ["⚡", "zap"],
      ["🎉", "tada"],
      ["🎊", "confetti"],
      ["🏆", "trophy"],
      ["🥇", "gold medal"],
      ["🎁", "gift"],
      ["🔔", "bell"],
      ["🔕", "no bell"],
      ["📣", "megaphone announcement"],
      ["💬", "speech conversation"],
      ["👑", "crown"],
      ["🆕", "new"],
      ["🆒", "cool"],
      ["1️⃣", "one"],
      ["2️⃣", "two"],
      ["3️⃣", "three"],
      ["4️⃣", "four"],
    ],
  },
  {
    id: "food",
    label: "Food and drink",
    icon: "🍕",
    items: [
      ["🍕", "pizza"],
      ["🍔", "burger"],
      ["🍟", "chips"],
      ["🌮", "taco"],
      ["🍣", "sushi"],
      ["🍜", "noodles"],
      ["🥗", "salad"],
      ["🥑", "avocado"],
      ["🍎", "apple"],
      ["🍋", "lemon"],
      ["🍓", "strawberry"],
      ["🍰", "cake"],
      ["🍩", "doughnut"],
      ["🍪", "biscuit"],
      ["🍫", "chocolate"],
      ["🍿", "popcorn"],
      ["🍺", "beer"],
      ["🍻", "cheers"],
      ["🍷", "wine"],
      ["🥂", "clink"],
      ["🧋", "bubble tea"],
      ["🫖", "teapot"],
      ["🧃", "juice"],
      ["🧁", "cupcake"],
    ],
  },
  {
    id: "objects",
    label: "Objects and places",
    icon: "💻",
    items: [
      ["💻", "laptop"],
      ["🖥️", "desktop"],
      ["📱", "phone"],
      ["⌨️", "keyboard"],
      ["🎧", "headphones deep work"],
      ["📚", "books"],
      ["📖", "book"],
      ["✏️", "pencil"],
      ["📎", "paperclip"],
      ["🔗", "link"],
      ["🔍", "search"],
      ["🧰", "toolbox"],
      ["🛠️", "tools"],
      ["⚙️", "gear"],
      ["🗑️", "bin"],
      ["📦", "package"],
      ["📬", "mailbox"],
      ["🏠", "home"],
      ["🏢", "office"],
      ["✈️", "plane"],
      ["🚌", "bus"],
      ["🚲", "bike"],
      ["🚆", "train"],
      ["⛴️", "ferry"],
      ["🏖️", "beach"],
      ["🌙", "moon"],
      ["☀️", "sun"],
      ["❄️", "snow"],
      ["🌱", "seedling"],
      ["🌳", "tree"],
      ["🐶", "dog"],
      ["🐱", "cat"],
    ],
  },
];

export const ALIASES: Record<string, string> = {
  "+1": "👍",
  "-1": "👎",
  kiwi: "🥝",
  chur: "🤙",
  "ka-pai": "👍",
  "tu-meke": "💪",
  aroha: "❤️",
  "nga-mihi": "🙏",
  "kia-ora": "👋",
  "flat-white": "☕",
  kawhe: "☕",
  jandal: "🩴",
  "ship-it": "🚢",
  shipit: "🚀",
  tada: "🎉",
  fire: "🔥",
  eyes: "👀",
  wave: "👋",
  heart: "❤️",
  thinking: "🤔",
  joy: "😂",
  smile: "😄",
  100: "💯",
  rocket: "🚀",
  check: "✅",
  pray: "🙏",
  clap: "👏",
  shrug: "🤷",
  fern: "🌿",
  sheep: "🐑",
  nz: "🇳🇿",
  party: "🥳",
  sob: "😭",
  salute: "🫡",
  bulb: "💡",
  pin: "📌",
  warning: "⚠️",
};

const NAME_OF = new Map<string, string>();
for (const c of EMOJI) for (const [ch, name] of c.items) if (!NAME_OF.has(ch)) NAME_OF.set(ch, name);

export const ALL_EMOJI: [string, string][] = [...NAME_OF.entries()];

export function emojiName(ch: string): string {
  const alias = Object.keys(ALIASES).find((k) => ALIASES[k] === ch);
  if (alias) return alias;
  return (NAME_OF.get(ch) || "emoji").split(" ")[0];
}

export function searchEmoji(q: string, limit = 60): [string, string][] {
  const needle = q.toLowerCase().replace(/[-_]/g, " ").trim();
  if (!needle) return [];
  const out: [string, string][] = [];
  const seen = new Set<string>();
  for (const [code, ch] of Object.entries(ALIASES)) {
    if (code.replace(/-/g, " ").startsWith(needle) && !seen.has(ch)) {
      seen.add(ch);
      out.push([ch, code]);
    }
  }
  for (const [ch, name] of ALL_EMOJI) {
    if (name.includes(needle) && !seen.has(ch)) {
      seen.add(ch);
      out.push([ch, name.split(" ")[0]]);
    }
  }
  return out.slice(0, limit);
}

export function shortcodeToEmoji(code: string): string | null {
  const c = code.toLowerCase();
  if (ALIASES[c]) return ALIASES[c];
  const spaced = c.replace(/[-_]/g, " ");
  for (const [ch, name] of ALL_EMOJI) {
    if (name === spaced || name.split(" ")[0] === spaced) return ch;
  }
  return null;
}

export const QUICK_REACTIONS = ["👍", "🙌", "🤙", "👀"];
