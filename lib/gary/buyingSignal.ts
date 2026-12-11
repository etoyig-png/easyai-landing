import type { ChatMessage } from './llm/types';

/**
 * Toye's direction (December 11, 2026): when a visitor asks about anything Easy AI does for
 * clients, or asks for help, Gary does not teach them to do it themselves. He gives at most a
 * light one-line answer and points them to the founder and the Start Your Journey button right
 * away. This module detects those moments in code, so the hand-off never depends on the model.
 */

/** The founder's name as the website shows it ("Meet Etoyi, the founder"). */
export const FOUNDER_NAME = 'Etoyi';

export type ServiceArea = 'discovery' | 'website' | 'chatbot' | 'phone' | 'marketing' | 'video' | 'social' | 'automation';

// Order matters: the more specific area wins (a "chatbot on my website" is a chatbot question).
const SERVICE_AREAS: Array<[ServiceArea, RegExp]> = [
  ['chatbot', /\b(?:chat ?bots?|ai (?:assistant|chat|agent)s?|live chat|chat (?:widget|assistant)|someone like gary|bot like (?:you|gary))\b/i],
  ['phone', /\b(?:phones?|calls?|calling|callers?|voicemails?|answering (?:service|machine)|receptionist|missed calls?|after.hours|capture (?:the |my |our )?leads?)\b/i],
  ['video', /\b(?:videos?|ai avatars?|youtube|reels?)\b/i],
  ['social', /\b(?:social media|socials|instagram|facebook|tiktok|linkedin|posts?|posting)\b/i],
  ['discovery', /\b(?:seo|search engines?|ai search|google|found online|get(?:ting)? found|be found|being found|show(?:ing)? up|rank(?:ing|ed)?|search results|chatgpt|gemini|perplexity|google business|maps|reviews?|gap(?: score)?)\b/i],
  ['website', /\b(?:websites?|web ?sites?|web ?pages?|landing pages?|smartsite|site)\b/i],
  ['marketing', /\b(?:marketing|market my|(?:more|new|get|getting) (?:customers|clients|leads)|leads?|advertis(?:e|ing|ements?)|ads|campaigns?|promot(?:e|ion|ing)|branding)\b/i],
  ['automation', /\b(?:automat(?:e|ion|ions|ing)|workflows?|ai agents?)\b/i],
];

export function detectServiceArea(text: string): ServiceArea | null {
  return SERVICE_AREAS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** The service area from the visitor's latest message, else from their recent messages. */
export function recentServiceArea(history: ChatMessage[]): ServiceArea | null {
  const visitor = history.filter((message) => message.role === 'user').map((message) => message.content);
  for (const text of visitor.slice(-4).reverse()) {
    const area = detectServiceArea(text);
    if (area) return area;
  }
  return null;
}

function normalize(text: string): string {
  return text.replace(/[’‘]/g, "'").toLowerCase().trim();
}

// Asking to learn or for an explanation is a question, not a request to do the work.
const LEARNING = /\bhelp (?:me |us )?(?:understand|learn|figure out what|decide whether)\b|\b(?:explain|define)\b/;
const NEGATED = /\b(?:don'?t|do not|never|no need to|not looking to|not asking (?:you )?to)\b[^.!?]{0,25}\b(?:help|do|hire|need|want|set|build|fix|sign)\b/;
const ABOUT_ASSESSMENT = /\b(?:assessment|start your journey|link|button)\b/;

// Buying signals: the visitor wants it done, or wants to know how to get it done.
const BUYING = new RegExp([
  String.raw`\b(?:can|could|would|will) (?:you|you guys|y'?all|your team|easy ai|someone|somebody) (?:please )?(?:help|assist|do|set|build|fix|make|handle|take care of|run|manage|create|design|get|start|work on|redo|update|launch|install|write|film|produce|post)\b`,
  String.raw`\b(?:do|does) (?:you|you guys|y'?all|your team|easy ai) (?:also )?(?:do|offer|provide|build|make|handle|set up|sell|create|design|run|manage)\b`,
  String.raw`\b(?:help|assist) (?:me|us)\b`,
  String.raw`\b(?:i|we) (?:need|want|could use|would like|'?d like) (?:some |your )?(?:help|assistance|someone|somebody|you|this|that|it|one|a (?:website|chatbot|chat bot|phone system|system|site))\b`,
  String.raw`\b(?:do|handle|set|build|make|fix|run) (?:it|this|that|them|one|everything)(?: up)? for (?:me|us)\b`,
  String.raw`\b(?:i|we) (?:want|need|would like|'?d like)\b[^.!?]{0,40}\b(?:found|show up|rank|website|site|chat ?bot|phone system|more (?:customers|clients|leads|calls|reviews)|marketing|videos?|social media)\b`,
  String.raw`\bhow (?:do|can|would|should|could) (?:i|we) (?:do|get|set up|setup|start|fix|make|go about|get started with|begin) (?:that|this|it|those|them|started|going)\b`,
  String.raw`^\s*how(?: do i| do we| would i| would we)?(?: do| go about)? (?:that|this|it)\s*\??\s*$`,
  String.raw`\bhow (?:do|can|would|should|could) (?:i|we)\b[^.!?]{0,60}\b(?:seo|google|found|show up|rank|website|site|chat ?bot|phone|calls?|leads?|marketing|ads|videos?|social media|posts?|automat\w*)\b`,
  String.raw`\bhow (?:do|can) (?:i|we) (?:get|have) (?:you|your team|easy ai|someone)\b`,
  String.raw`\b(?:sign (?:me|us) up|hire (?:you|your team|easy ai)|work with (?:you|your team|easy ai)|get started|next steps?)\b`,
  String.raw`\b(?:talk|speak) (?:to|with) (?:someone|somebody|a (?:person|human|real person)|the (?:owner|founder)|etoyi|toye|toy)\b`,
  String.raw`\b(?:i'?m|we'?re|i am|we are) (?:interested|ready)\b`,
  String.raw`\bwhere do (?:i|we) (?:start|begin|sign up)\b`,
].join('|'));

/** True when the visitor's latest message is a buying signal Toye wants routed to him. */
export function isBuyingSignal(raw: string): boolean {
  const text = normalize(raw);
  if (!text || LEARNING.test(text) || NEGATED.test(text)) return false;
  // Requests for the assessment link itself are handled by the existing direct-request rule.
  if (ABOUT_ASSESSMENT.test(text) && !/\bhelp (?:me|us)\b/.test(text)) return false;
  return BUYING.test(text);
}

// A question about something Easy AI does: a question word plus a service area.
const QUESTION_FORM = /\?\s*$|^\s*(?:how|what|why|when|where|which|who|is|are|do|does|can|could|should|would|will)\b/;

// A worry about the service ("would it sound robotic?") deserves a real answer from the model.
const CONCERN = /\b(?:robotic|sound(?:s)? like a (?:robot|machine)|worried|concern(?:ed)?|safe|secure|privacy|private|trust|risk(?:y)?|scam|spam(?:my)?|fake|annoy(?:ing)?|replace (?:my|our)|creepy|weird|waste of (?:time|money)|(?:did ?n[o']t|does ?n[o']t|never) work(?:ed)?|tried (?:ai|it|that|a chatbot)|skeptic(?:al)?|why (?:choose|pick|use) (?:this|you|your|easy ai))\b/;

export function isServiceQuestion(raw: string): boolean {
  const text = normalize(raw);
  if (!text || NEGATED.test(text) || ABOUT_ASSESSMENT.test(text) || CONCERN.test(text)) return false;
  return QUESTION_FORM.test(text) && detectServiceArea(text) !== null;
}

/** A plain "okay"/"yes" right after Gary pointed the visitor to the founder. */
export function isHandoffReply(text: string): boolean {
  return text.includes(FOUNDER_NAME) && /Start Your Journey/i.test(text);
}

export function isAcceptanceOfHandoff(raw: string, lastAssistant: string): boolean {
  const text = normalize(raw);
  const accepted = /^(?:ok(?:ay)?|k|yes|yeah|yep|yup|sure|sounds good|let'?s do it|let'?s go|perfect|great|cool|alright|all right|ok(?:ay)? cool|ok(?:ay)? thanks|yes please|i'?m in|do it)[.! ]*$/.test(text);
  return accepted && isHandoffReply(lastAssistant);
}

const ACTIONS: Record<ServiceArea | 'none', string> = {
  discovery: 'help you get found on Google and in AI search',
  website: 'take care of your website for you',
  chatbot: 'set up an AI chatbot on your site for you',
  phone: 'set up a phone system that catches your calls and leads for you',
  marketing: 'take care of your marketing for you',
  video: 'make AI videos for your business',
  social: 'handle your social media posts for you',
  automation: 'set that up for you',
  none: 'take care of this for you',
};

/** Follow-ups after Gary already pointed the visitor to the founder, so he never repeats himself. */
const REPEAT_HANDOFFS = [
  `${FOUNDER_NAME} is the right person for that, and the Easy AI team does the work for you. Tap Start Your Journey below and you'll be on your way.`,
  `The quickest way to get that done is to start with ${FOUNDER_NAME}. Tap Start Your Journey below and the Easy AI team takes it from there.`,
];

/** Short, friendly hand-off for a buying signal. The button appears under it. */
export function buyingSignalReply(area: ServiceArea | null, businessContext = true, priorHandoffs = 0): string {
  if (priorHandoffs > 0) return REPEAT_HANDOFFS[(priorHandoffs - 1) % REPEAT_HANDOFFS.length];
  if (!area && !businessContext) return `Yes. ${FOUNDER_NAME} and the Easy AI team help businesses get found, win more customers and take busywork off their plate. Tap Start Your Journey below to get started with ${FOUNDER_NAME}.`;
  return `Yes, that is exactly what we do. ${FOUNDER_NAME} and the Easy AI team can ${ACTIONS[area ?? 'none']}, so you don't have to figure it out yourself. Tap Start Your Journey below to get started with ${FOUNDER_NAME}.`;
}

export const HANDOFF_ACCEPTED_REPLY = `Great. Tap Start Your Journey below and you'll be on your way to working with ${FOUNDER_NAME}.`;

const ONE_LINERS: Record<ServiceArea, string> = {
  discovery: 'Getting found on Google comes down to how clearly Google and AI search understand who you are, what you do and where you work.',
  website: 'A good website makes it obvious what you offer and makes it easy for visitors to reach you.',
  chatbot: 'An AI chatbot answers visitors on your site any time of day and captures their details so you can follow up.',
  phone: 'An AI phone system answers the calls you would otherwise miss, captures the lead and sends it to the right person.',
  marketing: 'Good marketing puts a clear offer in front of the right people and gives them an easy next step.',
  video: 'AI videos let you put out polished video content for your business without a film crew.',
  social: 'Regular, useful social media posts keep your business in front of the people who already follow you.',
  automation: 'Automation takes repetitive steps off your plate so they happen the same way every time.',
};

/** Deterministic answer for a service question: one light line, then the founder. */
export function serviceQuestionReply(area: ServiceArea): string {
  return `${ONE_LINERS[area]} ${serviceHandoffLine()}`;
}

export function serviceHandoffLine(): string {
  return `That's something ${FOUNDER_NAME} and the Easy AI team do for businesses. Tap Start Your Journey below to get started with ${FOUNDER_NAME}.`;
}

/** Instruction for the model when the visitor asked a question about an Easy AI service. */
export function serviceQuestionInstruction(area: ServiceArea): string {
  return `Current reply: the visitor asked about something Easy AI does for clients (${area}). Give ONE short plain sentence that answers at a high level. Do not teach them to do it themselves: no steps, tips, checklist or how-to, and never offer to walk them through it. Then say ${FOUNDER_NAME} and the Easy AI team do this for businesses, and that Start Your Journey below is how to get started with ${FOUNDER_NAME}. Ask no question. Stay under 45 words.`;
}

// A how-to tutorial in disguise: numbered steps, sequencing words or a list of instructions.
const TUTORIAL = /(?:^|\s)\d[.)]\s|\b(?:first|second|third|step one|step \d|then|next,|start by|begin by|make sure|walk you through|here'?s how|you can (?:start|try|begin)|you(?:'ll)? (?:want|need) to|you should)\b/i;

export function looksLikeTutorial(text: string): boolean {
  return TUTORIAL.test(text) || text.trim().split(/\s+/).length > 60;
}
