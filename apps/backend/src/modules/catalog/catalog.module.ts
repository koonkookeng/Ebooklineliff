// SSOT Phase 008 §5.1 — catalog bounded-context module (DDD: domain/app/infra/presentation)
import { Module } from '@nestjs/common';
import { PrismaCatalogRepository } from './infrastructure/repositories/prisma-catalog.repository';
import { CreateProductUseCase } from './application/commands/create-product.command';
import { UpdateStockUseCase } from './application/commands/update-stock.command';
import { GetProductBySlugUseCase } from './application/queries/get-product-by-slug.query';
import { ListCatalogUseCase } from './application/queries/list-catalog.query';
import { CatalogResolver } from './presentation/graphql/catalog.resolver';
import { CatalogAdminController } from './presentation/rest/catalog-admin.controller';
import { PrismaProductSearchRepository } from './infrastructure/persistence/prisma-product-search.repository';
import { RedisSearchCacheAdapter } from './infrastructure/persistence/redis-search-cache.adapter';
import { SearchProductsHandler } from './application/handlers/search-products.handler';
import { PredictiveSearchHandler } from './application/handlers/predictive-search.handler';
import { ProductSearchResolver } from './presentation/resolvers/product-search.resolver';
import { ProductSearchController } from './presentation/rest/product-search.controller';
import { StorefrontService } from './services/storefront.service';
import { StorefrontTrustService } from './services/storefront-trust.service';
import { StorefrontResolver } from './resolvers/storefront.resolver';
import { StorefrontController } from './presentation/rest/storefront.controller';
import { StorefrontTrustController } from './presentation/rest/storefront-trust.controller';
import { HealthModule } from '../health/health.module';
// Phase 037: hierarchy structure (TOC/curriculum reads + ordered writes).
import { EbookDetailRepository } from './repositories/ebook-detail.repository';
import { CourseDetailRepository } from './repositories/course-detail.repository';
import { EbookStructureService } from './services/ebook-structure.service';
import { CourseStructureService } from './services/course-structure.service';
import { CatalogStructureController } from './controllers/catalog-structure.controller';

// NOTE: PrismaService + RedisClusterService come from global InfraModule (single connection pool).
@Module({
  imports: [HealthModule],
  controllers: [
    CatalogAdminController,
    ProductSearchController,
    StorefrontController,
    StorefrontTrustController,
    CatalogStructureController,
  ],
  providers: [
    PrismaCatalogRepository,
    CreateProductUseCase,
    UpdateStockUseCase,
    GetProductBySlugUseCase,
    ListCatalogUseCase,
    CatalogResolver,
    PrismaProductSearchRepository,
    RedisSearchCacheAdapter,
    SearchProductsHandler,
    PredictiveSearchHandler,
    ProductSearchResolver,
    StorefrontService,
    StorefrontTrustService,
    StorefrontResolver,
    EbookDetailRepository,
    CourseDetailRepository,
    EbookStructureService,
    CourseStructureService,
  ],
  exports: [PrismaCatalogRepository, CreateProductUseCase, UpdateStockUseCase, GetProductBySlugUseCase, ListCatalogUseCase, PrismaProductSearchRepository, SearchProductsHandler, PredictiveSearchHandler, StorefrontService],
})
export class CatalogModule {}
