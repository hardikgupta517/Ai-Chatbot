import { Controller, Post, Get, Param, Res, UseInterceptors, UploadedFile, Req } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FilesService } from './files.service';

@Controller('v1/files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any
  ) {
    const userId = req.user?.userId || 'test-user-id';
    return this.filesService.processAndUploadFile(userId, file);
  }

  @Get(':id')
  async getFile(@Param('id') id: string, @Res() res: any) {
    const fileRecord = await this.filesService.getFile(id);
    if (!fileRecord) {
      return res.status(404).send('File not found');
    }
    return res.sendFile(fileRecord.url);
  }
}
