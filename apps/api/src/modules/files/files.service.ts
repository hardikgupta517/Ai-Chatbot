import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { MemoryService } from '../memory/memory.service';
import * as fs from 'fs';
import * as path from 'path';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse');
import * as mammoth from 'mammoth';

@Injectable()
export class FilesService {
  constructor(
    private prisma: PrismaService,
    private memoryService: MemoryService
  ) {}

  async processAndUploadFile(userId: string, file: Express.Multer.File) {
    const uploadDir = path.join(process.cwd(), '.uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const uniqueFilename = `${Date.now()}-${file.originalname}`;
    const filePath = path.join(uploadDir, uniqueFilename);
    
    fs.writeFileSync(filePath, file.buffer);

    let status = 'PROCESSED';
    let textContent = '';

    try {
      if (file.mimetype === 'application/pdf') {
        const data = await pdfParse(file.buffer);
        textContent = data.text;
      } else if (
        file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        file.originalname.endsWith('.docx')
      ) {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        textContent = result.value;
      } else if (file.mimetype.startsWith('text/')) {
        textContent = file.buffer.toString('utf-8');
      }
    } catch (e) {
      console.error('Extraction error:', e);
      status = 'FAILED';
    }

    textContent = textContent.replace(/\0/g, '');

    const fileRecord = await this.prisma.file.create({
      data: {
        userId,
        filename: file.originalname,
        url: filePath,
        mimeType: file.mimetype,
        size: file.size,
        status,
      }
    });

    if (textContent && status === 'PROCESSED') {
      // Chunking logic (overlap of 50 chars, max chunk 1000 chars)
      const chunkSize = 1000;
      const overlap = 50;
      let start = 0;
      let chunkIndex = 0;

      while (start < textContent.length) {
        const chunk = textContent.slice(start, start + chunkSize);
        
        // Generate embedding and store
        try {
          const embedding = await this.memoryService.generateEmbedding(chunk);
          if (embedding.length) {
            await this.prisma.$executeRawUnsafe(
              `INSERT INTO "DocumentChunk" ("id", "fileId", "content", "chunkIndex", "embedding", "createdAt")
               VALUES (gen_random_uuid(), $1, $2, $3, $4::vector, NOW())`,
              fileRecord.id,
              chunk,
              chunkIndex,
              `[${embedding.join(',')}]`
            );
          }
        } catch (e) {
          console.error('Failed to embed chunk:', e);
        }

        start += chunkSize - overlap;
        chunkIndex++;
      }
    }

    return fileRecord;
  }

  async getFile(id: string) {
    return this.prisma.file.findUnique({
      where: { id }
    });
  }

}
