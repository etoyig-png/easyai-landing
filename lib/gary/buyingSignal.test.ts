import { describe, expect, it, vi } from 'vitest';
import { generateGaryReply } from './replyPipeline';
import { FOUNDER_NAME, isBuyingSignal, isServiceQuestion } from './buyingSignal';
import type { ChatMessage, LlmProviderAdapter } from './llm/types';
import type { GaryConversationState } from './systemPrompt';

// A model that coaches a do-it-yourself fix, the behavior Toye reported on December 11, 2026.
const TUTORIAL = 'Great question. First, claim your Google Business Profile. Then add your services and make sure your hours are right. Next, ask happy customers for reviews.';

function tutorialAdapter(): LlmProviderAdapter {
  return {
    provider: 'openai',
    generateChatCompletion: vi.fn().mockResolvedValue({ text: TUTORIAL, model: 'mock-model', provider: 'openai', stopReason: 'stop' }),
  };
}

async function converse(messages: string[], adapter: LlmProviderAdapter = tutorialAdapter()) {
  const state: GaryConversationState = { knownAnswers: [], visitorTurnCount: 0, assessmentOfferCount: 0, lastVisitorSafetyClass: 'none' };
  const history: ChatMessage[] = [{ role: 'assistant', content: 'What would you like help with today?' }];
  const replies: { text: string; offer: boolean }[] = [];
  for (const message of messages) {
    history.push({ role: 'user', content: message });
    const reply = await generateGaryReply(adapter, state, history);
    history.push({ role: 'assistant', content: reply.text });
    state.visitorTurnCount += 1;
    if (reply.offerAssessment) state.assessmentOfferCount += 1;
    replies.push({ text: reply.text, offer: reply.offerAssessment });
  }
  return replies;
}

describe('buying signals go to the founder, never a tutorial', () => {
  it("routes Toye's test conversation to the founder with the button on every reply", async () => {
    const replies = await converse(['How do I get found on Google search?', 'how do i do that?', 'can you help me?', 'okay']);
    for (const reply of replies) {
      expect(reply.offer).toBe(true);
      expect(reply.text).toContain(FOUNDER_NAME);
      expect(reply.text).toMatch(/Start Your Journey/);
      expect(reply.text).not.toMatch(/claim your Google Business Profile|walk you through|First,/i);
    }
    expect(new Set(replies.map((reply) => reply.text)).size).toBe(replies.length);
  });

  it('answers a service question in one light line and points to the founder', async () => {
    const [reply] = await converse(['What is SEO?']);
    expect(reply.offer).toBe(true);
    expect(reply.text).toContain(FOUNDER_NAME);
    expect(reply.text).not.toMatch(/First,|Then |Next,/);
  });

  it('keeps the approved price answer and shows the button with it', async () => {
    const [reply] = await converse(['How much?']);
    expect(reply.offer).toBe(true);
    expect(reply.text).toContain('typically starts at $299');
  });

  it.each([
    'can you help me?', 'Can you do this for me?', 'how do i do that?', 'Do you build websites?', 'Can you make AI videos for my business?',
    'I want more customers from Google', 'How do we get started?', 'Can I talk to someone?', 'Can you set up a chatbot like Gary?',
  ])('treats %s as a buying signal', (message) => {
    expect(isBuyingSignal(message)).toBe(true);
  });

  it.each(['We are in Tampa.', 'Our sales are weak.', "I don't need help with my website", 'Can you help me understand what AI search is?', 'thanks', 'Who wins the Super Bowl?'])(
    'does not treat %s as a buying signal', (message) => {
      expect(isBuyingSignal(message)).toBe(false);
    });

  it.each(['What is SEO?', 'Is a chatbot worth it?', 'What about social media posts?'])('treats %s as a service question', (message) => {
    expect(isServiceQuestion(message)).toBe(true);
  });
});

// Toye (Dec 11, 2026): visitors ask the same thing in many ways, so Gary must catch the intent,
// not two exact questions. These include wordings that are not in the lead-in list on purpose.
describe('many ways of asking for help go to the founder', () => {
  const PHRASINGS = [
    'How would I get my business on Google?', "What's the best way to get more customers?",
    'Is it possible to get my business to show up in ChatGPT?', 'Where do I start with my website?',
    'I need help with my website', 'do you guys do websites?', 'Can someone help me with SEO?',
    'What would it take to get a chatbot on my site?', "I'm trying to get more leads", 'help?', 'how',
    'hw do i get more customers', 'can u help me get found on google', 'yall do social media?',
    'any tips for getting more calls?', 'teach me how to do seo', 'need a website', 'webiste redesign?',
    'Whats involved in getting my shop to pop up when people search near me?',
    'Im a plumber and nobody can find me online. what can be done',
    'how hard is it to get an AI to answer my phones after hours', 'Got any advice on getting more reviews?',
    'looking to get a new site built', 'How would one go about getting listed in ChatGPT answers',
    'need more leads asap', 'whats the process for getting a chatbot', 'How do I even start with AI for my salon?',
    'Our follow up is a mess. Help', 'Is there anybody who can build me a booking system?',
    'what do you recommend for getting more foot traffic', 'how do i get my name out there',
    'I dont know where to begin with marketing', 'Would you be able to run my facebook ads?',
  ];
  it.each(PHRASINGS)('%s', async (message) => {
    const [reply] = await converse([message]);
    expect(reply.offer).toBe(true);
    expect(reply.text).toContain(FOUNDER_NAME);
    expect(reply.text).not.toMatch(/First, claim/);
  });

  it('still answers learning questions and refusals without a hand-off', () => {
    for (const message of ['Help me understand what AI search is', "I don't need help with my website, just curious", 'Would an AI phone system sound robotic?']) {
      expect(isBuyingSignal(message)).toBe(false);
    }
  });
});

describe('model judgment of a hand-off', () => {
  const marked = (text: string): LlmProviderAdapter => ({
    provider: 'openai',
    generateChatCompletion: vi.fn().mockResolvedValue({ text, model: 'mock-model', provider: 'openai', stopReason: 'stop' }),
  });

  it('shows the button when the model marks a hand-off to the founder for wording the code missed', async () => {
    const [reply] = await converse(['can this be done for my business too?'], marked(`${FOUNDER_NAME} and the Easy AI team can take that on for you. Tap Start Your Journey below. [[HANDOFF]]`));
    expect(reply.offer).toBe(true);
    expect(reply.text).not.toContain('[[HANDOFF]]');
  });

  it('ignores the marker on an off-topic question', async () => {
    const [reply] = await converse(['How do I change a flat tire?'], marked(`${FOUNDER_NAME} can help with that. Tap Start Your Journey below. [[HANDOFF]]`));
    expect(reply.offer).toBe(false);
    expect(reply.text).not.toContain('[[HANDOFF]]');
  });
});

describe('off-topic questions get one witty line and a steer back', () => {
  it.each(['How do I fix my car transmission?', 'How do I bake sourdough bread?', 'Can you help me with my math homework?', 'how do i get my toddler to sleep through the night', 'how do i get better at golf'])('%s', async (message) => {
    const [reply] = await converse([message]);
    expect(reply.offer).toBe(false);
    expect(reply.text).not.toMatch(/First, claim/);
    expect(reply.text).toContain('Helping businesses get found and win more customers');
  });
});

describe('opening choices for getting found and more leads', () => {
  it.each(['Getting found by the customers I want', 'Getting more leads and new customers'])('%s goes straight to Start Your Journey', async (option) => {
    const [reply] = await converse([option]);
    expect(reply.offer).toBe(true);
    expect(reply.text).toContain(FOUNDER_NAME);
  });
});
