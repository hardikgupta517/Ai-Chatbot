import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { PrismaService } from '../../prisma.service';
import { MemoryModule } from '../memory/memory.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [MemoryModule, FilesModule],
  controllers: [ChatController],
  providers: [ChatService, PrismaService],
})
export class ChatModule {}
