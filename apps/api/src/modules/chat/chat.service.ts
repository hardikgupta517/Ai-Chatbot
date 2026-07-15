import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { MemoryService } from '../memory/memory.service';
import { GoogleGenAI } from '@google/genai';
import { Observable } from 'rxjs';

@Injectable()
export class ChatService {
  private ai: GoogleGenAI;

  constructor(
    private prisma: PrismaService,
    private memoryService: MemoryService
  ) {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
  }

  streamChat(conversationId: string, message: string, userId: string, fileId?: string, useWebSearch?: boolean): Observable<any> {
    return new Observable((subscriber) => {
      (async () => {
        try {
          // 0. Authenticate / Verify Conversation
          let convo = await this.prisma.conversation.findFirst({
            where: { id: conversationId, userId }
          });
          if (!convo) {
            convo = await this.prisma.conversation.create({
              data: { id: conversationId, userId, title: message.substring(0, 50) }
            });
          }

          // 0.5 Enforce token limit
          const usageLogs = await this.prisma.usageLog.aggregate({
            where: { userId },
            _sum: { tokens: true }
          });
          const totalTokens = usageLogs._sum.tokens || 0;
          if (totalTokens > 1000000) { // 1M token limit
             subscriber.error(new Error('Token limit exceeded'));
             return;
          }

          let fileRecord = null;
          let geminiFileUri = null;
          let geminiMimeType = null;

          if (fileId) {
            fileRecord = await this.prisma.file.findFirst({ where: { id: fileId, userId } });
            if (fileRecord) {
              try {
                const uploadRes = await this.ai.files.upload({
                  file: fileRecord.url, // url stores the local file path
                  config: { mimeType: fileRecord.mimeType }
                });
                geminiFileUri = uploadRes.uri;
                geminiMimeType = uploadRes.mimeType;
              } catch (e) {
                console.error("Failed to upload file to Gemini:", e);
              }
            }
          }

          // 1. Persist the user message and generate embedding
          const embedding = await this.memoryService.generateEmbedding(message);
          await this.prisma.$executeRawUnsafe(
            `INSERT INTO "Message" ("id", "conversationId", "role", "content", "fileId", "embedding", "createdAt")
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::vector, NOW())`,
            conversationId,
            'USER',
            message,
            fileId || null,
            embedding.length ? `[${embedding.join(',')}]` : null
          );

          // 2. Retrieve history, semantic memory, RAG chunks, and global memory
          const pastMessages = await this.prisma.message.findMany({
            where: { conversationId },
            orderBy: { createdAt: 'asc' },
            take: 10,
          });
          const context = await this.memoryService.searchSimilarContext(conversationId, message, 3);
          const globalMemory = await this.memoryService.searchGlobalMemory(userId, message, 3);
          
          let ragContext: string[] = [];
          if (fileId) {
             ragContext = await this.memoryService.searchDocumentChunks(fileId, message, 5);
          }
          
          const systemPrompt = `You are a highly capable Enterprise AI assistant. IMPORTANT: When providing code or analyzing code from images, ALWAYS output it in standard Markdown format using language-specific code blocks (e.g., \`\`\`javascript). 
          
Here is some relevant context from past messages in this conversation:
${context.join('\n')}

Here is some relevant context from past conversations (long-term memory):
${globalMemory.join('\n')}

${ragContext.length > 0 ? `Here is relevant extracted text from the user's uploaded document:\n${ragContext.join('\n')}` : ''}
`;
          
          const promptContent: any = { role: 'user', parts: [{ text: systemPrompt }, { text: message }] };
          
          if (geminiFileUri && geminiMimeType) {
            promptContent.parts.unshift({
              fileData: {
                fileUri: geminiFileUri,
                mimeType: geminiMimeType
              }
            });
          }

          const contents = [
            ...pastMessages.map(m => ({ 
              role: m.role === 'USER' ? 'user' : 'model', 
              parts: [{ text: m.content }] 
            })),
            promptContent
          ];

          const reqOptions: any = {
            model: 'gemini-2.5-flash',
            contents,
            config: {}
          };

          if (useWebSearch) {
            reqOptions.config.tools = [{ googleSearch: {} }];
          }

          // 3. Stream from Gemini
          const responseStream = await this.ai.models.generateContentStream(reqOptions);

          let fullResponse = '';
          let usageMetadata = null;
          for await (const chunk of responseStream) {
            if (chunk.usageMetadata) {
              usageMetadata = chunk.usageMetadata;
            }

            const content = chunk.text || '';
            if (content) {
              fullResponse += content;
              subscriber.next({ data: { content } });
            }
          }

          if (fullResponse.trim()) {
            const assistantEmbedding = await this.memoryService.generateEmbedding(fullResponse);
            await this.prisma.$executeRawUnsafe(
              `INSERT INTO "Message" ("id", "conversationId", "role", "content", "embedding", "createdAt")
               VALUES (gen_random_uuid(), $1, $2, $3, $4::vector, NOW())`,
              conversationId,
              'ASSISTANT',
              fullResponse,
              assistantEmbedding.length ? `[${assistantEmbedding.join(',')}]` : null
            );
          } else {
            subscriber.next({ data: { error: "I'm sorry, but I am unable to provide a response for that request." } });
          }
          
          if (usageMetadata) {
            await this.prisma.usageLog.create({
              data: {
                userId,
                tokens: usageMetadata.totalTokenCount,
                inputTokens: usageMetadata.promptTokenCount,
                outputTokens: usageMetadata.candidatesTokenCount,
                model: 'gemini-2.5-flash',
              }
            });
          }

          subscriber.complete();
        } catch (error: any) {
          console.error("Stream Chat Error:", error);
          subscriber.next({ data: { error: error.message || "An unexpected error occurred during chat generation." } });
          subscriber.complete();
        }
      })();
    });
  }
  async getConversations(userId: string) {
    return this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, updatedAt: true }
    });
  }

  async deleteConversation(id: string, userId: string) {
    // Summarize the conversation to long-term memory before deleting
    await this.memoryService.summarizeConversation(id, userId);

    return this.prisma.conversation.delete({
      where: { id, userId }
    });
  }

  async getMessages(conversationId: string, userId: string) {
    // Verify conversation belongs to user
    const convo = await this.prisma.conversation.findFirst({
      where: { id: conversationId, userId }
    });
    if (!convo) {
      return [];
    }
    
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true,
        createdAt: true,
        fileId: true,
        file: {
          select: { mimeType: true }
        }
      }
    });
  }
}
