export const KUPU: [string, string, string][] = [
  [
    "Collaboration",
    "Working together towards a shared goal.",
    "Collaboration with support helped us fix the onboarding flow.",
  ],
  ["Purpose", "The reason a piece of work exists.", "What is the purpose of this sprint?"],
  ["Perspective", "A way of seeing or thinking about something.", "What is your perspective on the draft?"],
  [
    "Deliberate",
    "To discuss something carefully before deciding.",
    "Let us deliberate before we commit to the strategy.",
  ],
  ["Hospitality", "Making others feel welcome and cared for.", "Good onboarding makes people feel welcome."],
  [
    "Stewardship",
    "Taking responsibility for the care of something.",
    "Data stewardship includes deciding who can access customer data.",
  ],
  ["Rapport", "A relationship based on mutual understanding.", "The meetup helped us build rapport across teams."],
  [
    "Insight",
    "A clear understanding of something that was hard to see.",
    "What insight did we gain from the exit interviews?",
  ],
  ["Endorse", "To publicly express support for something.", "I endorse that proposal."],
  ["Assist", "To help someone do something.", "Can someone assist with the launch checklist?"],
  ["Gathering", "An occasion when people come together.", "See you at the gathering on Wednesday."],
  [
    "Dialogue",
    "A conversation in which people exchange ideas.",
    "The retrospective opened a dialogue about handovers.",
  ],
];

export function kupuText(index = Math.floor(Math.random() * KUPU.length)): string {
  const [word, meaning, example] = KUPU[index % KUPU.length];
  return `*Word of the Day* :sunrise:\n\n*${word}*\n${meaning}\n\n> ${example}`;
}
