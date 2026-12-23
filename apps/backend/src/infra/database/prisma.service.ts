// SSOT Phase 002 §5/§7 — Prisma service with pool lifecycle + vector search
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { pooledDatabaseUrl } from './pool-config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    // F-012: apply DATABASE_POOL_MAX to the Prisma pool (connection_limit).
    const datasourceUrl = pooledDatabaseUrl(process.env.DATABASE_URL, process.env.DATABASE_POOL_MAX);
    super({
      ...(datasourceUrl ? { datasourceUrl } : {}),
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('PostgreSQL 16 connected (pgvector ready).');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  // Vector similarity search (Cosine Distance) for AI recommendations.
  // Tenant-scoped: the embeddings table carries no cross-tenant read path.
  async searchSimilarEbookChapters(queryVector: number[], tenantId: string, topK = 5) {
    if (!tenantId) throw new Error('tenantId is required for vector search');
    const vectorString = `[${queryVector.join(',')}]`;
    return await this.$queryRawUnsafe<
      { id: string; content_type: string; reference_id: string; chunk_index: number; similarity: number }[]
    >(
      `SELECT id, content_type, reference_id, chunk_index,
              1 - (embedding <=> $1::vector) AS similarity
       FROM content_vector_embeddings
       WHERE tenant_id = $2::uuid
       ORDER BY embedding <=> $1::vector
       LIMIT $3;`,
      vectorString,
      tenantId,
      topK,
    );
  }
}
