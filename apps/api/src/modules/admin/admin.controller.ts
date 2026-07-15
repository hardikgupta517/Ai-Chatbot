import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service';
import { PrismaService } from '../../prisma.service';

@Controller('v1/admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly prisma: PrismaService
  ) {}



  @Get('dashboard')
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('users')
  async getUsers() {
    return this.adminService.getAllUsers();
  }
}
