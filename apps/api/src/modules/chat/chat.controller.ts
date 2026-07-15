import { Controller, Post, Body, Req, Sse, Get, Delete, Param } from '@nestjs/common';
import { ChatService } from './chat.service';
import { Observable } from 'rxjs';

@Controller('v1/chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('stream')
  @Sse('stream')
  streamMessage(@Body() body: { conversationId: string; message: string; fileId?: string; useWebSearch?: boolean }, @Req() req: any): Observable<any> {
    const userId = req.user?.userId || 'test-user-id';
    return this.chatService.streamChat(body.conversationId, body.message, userId, body.fileId, body.useWebSearch);
  }

  @Get('conversations')
  async getConversations(@Req() req: any) {
    const userId = req.user?.userId || 'test-user-id';
    return this.chatService.getConversations(userId);
  }

  @Delete('conversations/:id')
  async deleteConversation(@Param('id') id: string, @Req() req: any) {
    const userId = req.user?.userId || 'test-user-id';
    return this.chatService.deleteConversation(id, userId);
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id') id: string, @Req() req: any) {
    const userId = req.user?.userId || 'test-user-id';
    return this.chatService.getMessages(id, userId);
  }
}
