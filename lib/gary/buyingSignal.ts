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
  ['discovery', /\b(?:seo|search engines?|ai search|google|found online|get(?:ting)? found|be found|being found|show(?:ing)? up|rank(?:ing|ed)?|search results|chatgpt|gemini|perplexity|google business|maps|reviews?|gap(?: score)?|find (?:my|our|the) (?:business|company|shop)|(?:get|getting|be|being) (?:seen|noticed|discovered)|(?:get|getting) (?:my|our|the) (?:business|company|name|shop) (?:seen|noticed|found|out there|discovered)|visib(?:le|ility)|pop(?:s|ping)? up|near me|online presence|find (?:me|us)(?: online)?|(?:my|our) name out there)\b/i],
  ['website', /\b(?:websites?|web ?sites?|web ?pages?|landing pages?|smartsite|site)\b/i],
  ['marketing', /\b(?:marketing|market (?:my|our)|(?:more|new|get|getting|find|finding|bring in|attract) (?:customers|clients|leads|business|sales|bookings|jobs)|leads?|advertis(?:e|ing|ements?)|ads|campaigns?|promot(?:e|ion|ing)|branding|grow (?:my|our|the) business|foot traffic|walk.?ins)\b/i],
  ['automation', /\b(?:automat(?:e|ion|ions|ing)|workflows?|ai agents?|booking (?:system|software|tool|app)s?|appointment (?:reminders?|booking|scheduling)|crm|ai (?:for|in|into|with) (?:my|our|a) [a-z]+)\b/i],
];

export function detectServiceArea(text: string): ServiceArea | null {
  const normalized = normalize(text);
  return SERVICE_AREAS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? null;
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

// Casual spelling and common typos, so "can u help w my webiste" reads like the full sentence.
const SLANG: Array<[RegExp, string]> = [
  [/\b(?:y'?all|ya'?ll|yall)\b/g, 'you guys'],
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\b(?:plz|pls|plzz)\b/g, 'please'],
  [/\btryna\b/g, 'trying to'],
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bgotta\b/g, 'got to'],
  [/\b(?:hw|hpw|hoe w)\b/g, 'how'],
  [/\bim\b/g, "i'm"],
  [/\bw\/\s*/g, 'with '],
  [/\b(?:webiste|wesbite|websit|webstie|websiet|webite|wbsite)\b/g, 'website'],
  [/\b(?:googel|gogle|goolge|googl)\b/g, 'google'],
  [/\b(?:chatbox|chat box|chatbott)\b/g, 'chatbot'],
  [/\b(?:custmers|costumers|cusomers|customres)\b/g, 'customers'],
  [/\b(?:buisness|busness|bussiness|businesss|biz)\b/g, 'business'],
];

export function normalize(text: string): string {
  let out = text.replace(/[’‘]/g, "'").toLowerCase().trim();
  for (const [pattern, replacement] of SLANG) out = out.replace(pattern, replacement);
  return out;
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

/**
 * Lead-ins visitors use when they want to know how to get something done (Toye, Dec 11: "it needs
 * to catch the many ways that question can be asked"). These are examples of the rule, not the
 * whole rule: any of these about something Easy AI does goes to the founder. The model is also
 * told to hand off any other wording it judges to mean the same thing.
 */
export const HOW_TO_LEAD_INS = [
  String.raw`how (?:do|can|could|would|should|might|does|did|will) (?:i|we|my business|our business|a business|businesses|someone|people|you)`,
  String.raw`how to`,
  String.raw`how (?:much|long) (?:would|will|does|do|is|for)`,
  String.raw`(?:what'?s|what is|whats) (?:the |a )?(?:best|easiest|fastest|quickest|cheapest|right|good|smartest) way`,
  String.raw`(?:best|easiest|fastest|quickest) ways? to`,
  String.raw`ways? to`,
  String.raw`is (?:it|there a way|there any way) (?:possible )?to`,
  String.raw`is there (?:a|any) way`,
  String.raw`what (?:would|will|does|do) it (?:take|cost)`,
  String.raw`what (?:do|should|would|can|could) (?:i|we) (?:need to |have to )?do`,
  String.raw`what (?:steps|do i need|should i)`,
  String.raw`where (?:do|should|can|would) (?:i|we) (?:start|begin|go)`,
  String.raw`(?:i'?m|we'?re|i am|we are|been) trying to`,
  String.raw`(?:any|some|got any) (?:tips|advice|ideas|suggestions)`,
  String.raw`(?:tips|advice|ideas|suggestions) (?:for|on|to|about)`,
  String.raw`(?:teach|show|tell|walk) (?:me|us) (?:how|the way|through)`,
  String.raw`guide (?:me|us)`,
  String.raw`(?:i|we) (?:need|want|could use|would like|'?d like|am looking for|are looking for|'?m looking for|'?re looking for) (?:help|someone|somebody|a|an|some|more|new|to|my|our)\b`,
  String.raw`(?:need|want|looking for|in need of) (?:a|an|some|more|new|help)`,
  String.raw`(?:can|could|may) (?:i|we) (?:get|have)`,
  String.raw`(?:can|could|would) (?:someone|somebody|anyone|anybody|you guys|your team)`,
  String.raw`(?:help|assistance) (?:with|on|for)`,
  String.raw`help\b`,
  String.raw`what can (?:be done|you do|i do|we do)`,
  String.raw`(?:what'?s|whats|what is) (?:involved|the process)`,
  String.raw`(?:how|where) (?:do|should|can) (?:i|we) even`,
  String.raw`(?:don'?t|do not|dont) know (?:where|how) to`,
  String.raw`where to (?:start|begin)`,
  String.raw`looking to`,
  String.raw`is there (?:anybody|anyone|someone|somebody)`,
  String.raw`(?:can|could) (?:this|that|it) be done`,
  String.raw`what (?:do|would) you (?:recommend|suggest)`,
  String.raw`(?:i|we) (?:want|wanna|need) to`,
  String.raw`(?:^|[.!?] )(?:want|need) to`,
];
const HOW_TO = new RegExp(String.raw`(?:^|\b)(?:${HOW_TO_LEAD_INS.join("|")})`);

// Short, casual asks that only make sense as "how do I get that done?" or "help me".
const SHORT_ASK = /^(?:help|help me|help please|please help|help us|i need help|need help|how|how so|how exactly|how though|how tho|so how|and how|ok(?:ay)? how|but how|how do i|how do we|how\s*\?+|what now|now what|what do i do|what should i do|where do i start|where do we start|how do i start|how do we start)[?!. ]*$/;

/** True when the visitor's latest message is a buying signal Toye wants routed to him. */
export function isBuyingSignal(raw: string): boolean {
  const text = normalize(raw);
  if (!text || LEARNING.test(text) || NEGATED.test(text)) return false;
  // Requests for the assessment link itself are handled by the existing direct-request rule.
  if (ABOUT_ASSESSMENT.test(text) && !/\bhelp (?:me|us)\b/.test(text)) return false;
  if (BUYING.test(text) || SHORT_ASK.test(text)) return true;
  // A how-to or request lead-in about anything Easy AI does, however it is worded.
  if (HOW_TO.test(text) && detectServiceArea(text) !== null && !CONCERN.test(text)) return true;
  // A bare request naming a service ("need a website", "website help", "seo?").
  return isBareServiceRequest(text);
}

const BARE_SERVICE = /^(?:(?:a |an |some |new )?(?:website|site|web design|seo|chatbot|chat bot|ai chatbot|ai receptionist|phone system|answering service|marketing|social media|ai videos?|ads|google ads|facebook ads|automation|leads|more leads|more customers|google ranking|google business profile|reviews)(?: help| please| redesign| setup| set up| services?| work| for my business| for my company)?|(?:website|seo|marketing|social media|chatbot|leads|ads) (?:help|services?|setup|set up|redesign))[?!. ]*$/;
function isBareServiceRequest(text: string): boolean {
  return BARE_SERVICE.test(text);
}

// How-to and help requests about things Easy AI does not do ("how do I fix my car?"). These get a
// witty one-liner and a steer back (Toye, Dec 11), never a how-to.
const AI_OR_BUSINESS = /\b(?:ai|a\.i\.|artificial intelligence|automat\w*|software|tools?|crm|business|company|shop|store|restaurant|clinic|practice|customers?|clients?|leads?|sales|revenue|marketing|website|site|employees?|staff|team|payroll|invoices?|quotes?|bookings?|appointments?|calls?|easy ai|gary|etoyi|toye|assessment|journey|gap|aim|smartsite|briq)\b/;
const ABOUT_US = /\b(?:about (?:you|your|easy)|what (?:you|your)|your (?:services?|company|team|prices?|pricing|work|hours|email|phone|number)|you (?:guys )?(?:do|offer|charge))\b/;
export function isOutOfRangeRequest(raw: string): boolean {
  const text = normalize(raw);
  if (!text || SHORT_ASK.test(text) || !HOW_TO.test(text)) return false;
  if (detectServiceArea(text) !== null || AI_OR_BUSINESS.test(text) || ABOUT_US.test(text)) return false;
  // "How much does this cost?" or "Why would that help?" points back at the conversation, and
  // money questions belong to the approved price answer, so neither is a detour.
  if (/\b(?:it|this|that|these|those|them|something|anything|one)\b/.test(text) || /\b(?:cost|costs|price|pricing|charge|budget|fee|fees|pay|run)\b/.test(text)) return false;
  // Needs an actual subject after the lead-in ("can you help me?" alone is a buying signal).
  return (text.match(/[a-z]{3,}/g) ?? []).length >= 4;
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

// Stricter than looksLikeTutorial, for one-line jokes that may say "then" in passing.
const STEPS = /(?:^|\s)\d[.)]\s|\bfirst,|\b(?:step one|step \d|start by|begin by|here'?s how|you(?:'ll)? (?:want|need) to|make sure (?:you|to))\b|\b(?:first|next|then),? [a-z]+ (?:the|your|a)\b/i;
export function looksLikeSteps(text: string): boolean {
  return STEPS.test(text);
}

/**
 * Opening choices that are straight requests for what Easy AI does (Toye, Dec 11: the opening
 * needs a choice about getting more leads and getting found). Picking one goes to the founder.
 */
export const OPENING_HANDOFF_OPTIONS: Record<string, string> = {
  'Getting found by the customers I want': `Yes, that is exactly what we do. ${FOUNDER_NAME} and the Easy AI team help businesses show up on Google and in AI search for the customers they want. Tap Start Your Journey below to get started with ${FOUNDER_NAME}.`,
  'Getting more leads and new customers': `Yes, that is exactly what we do. ${FOUNDER_NAME} and the Easy AI team help businesses bring in more leads and turn them into customers. Tap Start Your Journey below to get started with ${FOUNDER_NAME}.`,
};
export function openingOptionHandoff(raw: string): string | null {
  const text = raw.trim().replace(/[.!]+$/, '');
  const match = Object.keys(OPENING_HANDOFF_OPTIONS).find((option) => option.toLowerCase() === text.toLowerCase());
  return match ? OPENING_HANDOFF_OPTIONS[match] : null;
}

/** The model marks a reply that hands the visitor to the founder for wording the code missed. */
export const HANDOFF_MARKER = '[[HANDOFF]]';
