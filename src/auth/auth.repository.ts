import { Injectable } from '@nestjs/common';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaService } from '../prisma/prisma.service';

/** Better Auth reads and writes users, sessions, accounts and verifications through this adapter. */
@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  adapter(): ReturnType<typeof prismaAdapter> {
    return prismaAdapter(this.prisma, { provider: 'postgresql' });
  }
}
