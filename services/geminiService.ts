
import { GoogleGenAI, Type } from "@google/genai";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  /**
   * Generates a professional, high-conversion proposal pitch based on job description.
   */
  async generateProposalAssistant(jobTitle: string, jobDescription: string): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Role: World-Class Freelance Consultant & Technical Architect.
      Task: Write a high-conversion, professional project proposal for a client.
      Project Title: "${jobTitle}"
      Project Context: "${jobDescription}"
      
      Requirements:
      1. Start with a powerful technical hook that shows deep understanding of the problem.
      2. Briefly mention 10+ years of expertise in similar distributed systems.
      3. Focus on "Outcome" and "Reliability".
      4. Length: Exactly 3-4 professional, punchy sentences.
      5. Tone: Confident, technical, and executive.
      
      Do not use generic fluff like "I am excited to bid". Start directly with the solution-oriented hook.`,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text || "I have analyzed your technical requirements for " + jobTitle + " and can implement a scalable, high-performance solution tailored to your architecture. My approach prioritizes modular design and rapid deployment without compromising on system integrity. Let's synchronize to discuss the technical roadmap and milestones.";
  }
}

export const geminiService = new GeminiService();
