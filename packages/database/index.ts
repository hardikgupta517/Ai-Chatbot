import pkg from '@prisma/client';
const { PrismaClient } = pkg;

const prisma = new PrismaClient();

export { prisma, PrismaClient };
export * from '@prisma/client';
