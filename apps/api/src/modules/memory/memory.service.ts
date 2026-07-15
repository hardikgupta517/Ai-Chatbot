import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class MemoryService {
  private ai: GoogleGenAI;

  constructor(private prisma: PrismaService) {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
  }



  async generateEmbedding(text: string): Promise<number[]> {
    if (!text || !text.trim()) {
      return [];
    }
    const response = await this.ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text,
    });
    return response.embeddings?.[0]?.values || [];
  }

  async searchSimilarContext(conversationId: string, query: string, limit = 5): Promise<string[]> {
    const embedding = await this.generateEmbedding(query);
    if (!embedding.length) return [];
    
    // Use raw query for pgvector similarity search
    const results = (await this.prisma.$queryRawUnsafe(
      `SELECT id, content, 1 - (embedding <=> $1::vector) as similarity
       FROM "Message"
       WHERE "conversationId" = $2 AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      `[${embedding.join(',')}]`,
      conversationId,
      limit
    )) as any[];

    return results.map(r => r.content);
  }

  async searchDocumentChunks(fileId: string, query: string, limit = 5): Promise<string[]> {
    const embedding = await this.generateEmbedding(query);
    if (!embedding.length) return [];
    
    const results = (await this.prisma.$queryRawUnsafe(
      `SELECT id, content, 1 - (embedding <=> $1::vector) as similarity
       FROM "DocumentChunk"
       WHERE "fileId" = $2 AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      `[${embedding.join(',')}]`,
      fileId,
      limit
    )) as any[];

    return results.map(r => r.content);
  }

  async searchGlobalMemory(userId: string, query: string, limit = 3): Promise<string[]> {
    const embedding = await this.generateEmbedding(query);
    if (!embedding.length) return [];
    
    const results = (await this.prisma.$queryRawUnsafe(
      `SELECT id, summary, 1 - (embedding <=> $1::vector) as similarity
       FROM "MemorySummary"
       WHERE "userId" = $2 AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      `[${embedding.join(',')}]`,
      userId,
      limit
    )) as any[];

    return results.map(r => r.summary);
  }

  async summarizeConversation(conversationId: string, userId: string) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    
    if (messages.length < 2) return;

    const chatText = messages.map(m => `${m.role}: ${m.content}`).join('\n');
    
    const prompt = `Summarize the key information, facts, and user preferences from this conversation in a concise paragraph. Focus on long-term knowledge that would be useful in future interactions:\n\n${chatText}`;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const summaryText = response.text;
      if (summaryText) {
        const embedding = await this.generateEmbedding(summaryText);
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO "MemorySummary" ("id", "userId", "conversationId", "summary", "embedding", "createdAt")
           VALUES (gen_random_uuid(), $1, $2, $3, $4::vector, NOW())`,
          userId,
          conversationId,
          summaryText,
          embedding.length ? `[${embedding.join(',')}]` : null
        );
      }
    } catch (e) {
      console.error('Failed to summarize conversation:', e);
    }
  }
}
