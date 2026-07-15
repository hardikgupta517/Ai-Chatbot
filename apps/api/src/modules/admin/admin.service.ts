import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const totalUsers = await this.prisma.user.count();
    const totalConversations = await this.prisma.conversation.count();
    const totalMessages = await this.prisma.message.count();
    const totalFiles = await this.prisma.file.count();
    
    const usageLogs = await this.prisma.usageLog.aggregate({
      _sum: {
        tokens: true
      }
    });
    const totalTokens = usageLogs._sum.tokens || 0;

    const recentUsers = await this.prisma.user.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, createdAt: true, isAdmin: true }
    });

    const activeUsers = await this.prisma.user.findMany({
      take: 5,
      orderBy: {
        conversations: {
          _count: 'desc'
        }
      },
      select: { id: true, email: true, _count: { select: { conversations: true } } }
    });

    return {
      overview: {
        totalUsers,
        totalConversations,
        totalMessages,
        totalFiles,
        totalTokens
      },
      recentUsers,
      activeUsers
    };
  }

  async getAllUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        _count: {
          select: {
            conversations: true,
            files: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
