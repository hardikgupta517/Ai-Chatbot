import { Controller, Post, Get, Body, Req, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma.service';

@Controller('v1/auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private prisma: PrismaService
  ) {}

  @Post('login')
  async login(@Body() body: any) {
    const user = await this.authService.validateUser(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.authService.login(user);
  }

  @Post('register')
  async register(@Body() body: any) {
    return this.authService.register({ email: body.email, pass: body.password });
  }


  @Get('me/usage')
  async getUsage(@Req() req: any) {
    const userId = req.user?.userId || 'test-user-id';
    const usageLogs = await this.prisma.usageLog.aggregate({
      where: { userId },
      _sum: { tokens: true, inputTokens: true, outputTokens: true }
    });
    return {
      tokens: usageLogs._sum.tokens || 0,
      inputTokens: usageLogs._sum.inputTokens || 0,
      outputTokens: usageLogs._sum.outputTokens || 0,
      limit: 1000000
    };
  }
}
