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
