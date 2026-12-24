/**
 * Demo catalog seed for local development.
 *
 * - Idempotent: products keyed by slug, categories by slug, users by email,
 *   course sections by (courseId, sectionOrder), banners by fixed id.
 * - Creates a SUPER_ADMIN and a SELLER account plus sample E-Book/course
 *   products so the storefront feed and PDP have real rows to render.
 * - Safe to rerun: `pnpm seed:demo`
 *
 * Run with the backend DATABASE_URL available:
 *   set -a; source .env; set +a; pnpm seed:demo
 */
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TENANT_SLUG = 'default';
const PUBLIC_BASE = process.env.SEED_PUBLIC_BASE_URL ?? 'http://localhost:3000';
const ADMIN_EMAIL = 'admin@ebook.local';
const SELLER_EMAIL = 'seller@ebook.local';

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const EBookSeed = [
  {
    slug: 'ebook-nestjs-fastify-guide',
    title: 'NestJS + Fastify: คู่มือสร้าง Backend จริง',
    description:
      'สร้าง Backend ด้วย NestJS และ Fastify ตั้งแต่โครงสร้างโมดูล, Prisma, Validation, Auth ไปจนถึงการทดสอบและ deploy',
    cover: '/covers/ebook-nestjs-fastify.svg',
    price: 299,
    discountPrice: 249,
    rating: 4.8,
    soldCount: 128,
    featured: true,
    totalPages: 320,
    previewPages: 20,
  },
  {
    slug: 'ebook-typescript-basics',
    title: 'TypeScript พื้นฐานถึงใช้งานจริง',
    description:
      'ปูพื้นฐาน TypeScript แบบเข้าใจง่าย ตั้งแต่ type, generic, narrowing ไปจนถึงการใช้งานกับ React และ Node.js',
    cover: '/covers/ebook-typescript-basics.svg',
    price: 199,
    discountPrice: null,
    rating: 4.6,
    soldCount: 76,
    featured: false,
    totalPages: 180,
    previewPages: 15,
  },
  {
    slug: 'ebook-line-liff-reader',
    title: 'LINE LIFF E-Book Reader ตั้งแต่ศูนย์',
    description:
      'ออกแบบและสร้าง E-Book Reader บน LINE LIFF ที่คุมหน่วยความจำต่ำกว่า 30MB พร้อม Canvas, caching และ DRM เบื้องต้น',
    cover: '/covers/ebook-line-liff-reader.svg',
    price: 349,
    discountPrice: 299,
    rating: 4.9,
    soldCount: 54,
    featured: true,
    totalPages: 240,
    previewPages: 18,
  },
  {
    slug: 'ebook-digital-business-growth',
    title: 'ธุรกิจดิจิทัล: กลยุทธ์การตลาดและการขายจริง',
    description:
      'คู่มือทำธุรกิจออนไลน์ การตลาด การขาย และการลงทุนอสังหาฯ เบื้องต้น พร้อมกรณีศึกษาและตัวชี้วัดที่ใช้ได้จริง',
    cover: '/covers/ebook-digital-business-growth.svg',
    price: 279,
    discountPrice: 199,
    rating: 4.7,
    soldCount: 88,
    featured: false,
    totalPages: 210,
    previewPages: 16,
  },
  {
    slug: 'ebook-mindset-psychology',
    title: 'จิตวิทยาการเติบโต: Mindset & Productivity',
    description:
      'เข้าใจจิตวิทยาและพัฒนาตัวเอง สร้างนิสัย ภาวะผู้นำ และความเชื่อมั่น ผ่านแบบฝึกหัดที่ทำตามได้ทุกวัน',
    cover: '/covers/ebook-mindset-psychology.svg',
    price: 259,
    discountPrice: null,
    rating: 4.8,
    soldCount: 142,
    featured: true,
    totalPages: 190,
    previewPages: 12,
  },
] as const;

const CourseSeed = [
  {
    slug: 'course-line-liff-fullstack',
    title: 'Fullstack LINE LIFF: จาก Zero ถึง Production',
    description:
      'เรียนครบทั้ง LINE MINI App, Next.js, NestJS, Prisma และการ deploy ระบบจริง พร้อม workshop ทุกบท',
    cover: '/covers/course-line-liff-fullstack.svg',
    price: 1990,
    discountPrice: 1490,
    rating: 4.9,
    soldCount: 63,
    featured: true,
    totalHours: 12.5,
    sections: [
      {
        title: 'ปูพื้นฐาน LINE MINI App',
        lessons: [
          { title: 'LINE Platform คืออะไร', durationSec: 480, isPreview: true },
          { title: 'สร้าง MINI App และ LIFF', durationSec: 720, isPreview: true },
          { title: 'LIFF SDK เบื้องต้น', durationSec: 900, isPreview: false },
        ],
      },
      {
        title: 'Backend NestJS + Prisma',
        lessons: [
          { title: 'โครงสร้างโมดูลแบบ DDD', durationSec: 780, isPreview: false },
          { title: 'Prisma schema และ migration', durationSec: 840, isPreview: false },
          { title: 'Auth และ Webhook', durationSec: 960, isPreview: false },
        ],
      },
    ],
  },
  {
    slug: 'course-nextjs-storefront',
    title: 'Next.js 15 Storefront + PWA',
    description:
      'สร้างหน้าร้าน E-Commerce ด้วย Next.js 15 App Router พร้อม PWA, offline cache และการวัด performance',
    cover: '/covers/course-nextjs-storefront.svg',
    price: 1490,
    discountPrice: null,
    rating: 4.7,
    soldCount: 21,
    featured: false,
    totalHours: 8,
    sections: [
      {
        title: 'App Router และ Data Fetching',
        lessons: [
          { title: 'Server vs Client Components', durationSec: 600, isPreview: true },
          { title: 'Caching และ Revalidation', durationSec: 720, isPreview: false },
        ],
      },
      {
        title: 'PWA และ Offline-first',
        lessons: [
          { title: 'Service Worker เบื้องต้น', durationSec: 660, isPreview: false },
          { title: 'IndexedDB cache สำหรับ Reader', durationSec: 780, isPreview: false },
        ],
      },
    ],
  },
  {
    slug: 'course-ai-prompt-engineering',
    title: 'AI Prompt Engineering สำหรับงานจริง',
    description:
      'เรียนการเขียน Prompt สำหรับ AI และ Coding Assistant ตั้งแต่พื้นฐานจนประยุกต์กับงานธุรกิจและนักพัฒนา',
    cover: '/covers/course-ai-prompt-engineering.svg',
    price: 1290,
    discountPrice: 990,
    rating: 4.8,
    soldCount: 57,
    featured: true,
    totalHours: 6.5,
    sections: [
      {
        title: 'พื้นฐาน Prompt Engineering',
        lessons: [
          { title: 'โครงสร้าง Prompt ที่ดี', durationSec: 540, isPreview: true },
          { title: 'Few-shot และ Chain of Thought', durationSec: 720, isPreview: true },
        ],
      },
      {
        title: 'ประยุกต์ใช้กับงานจริง',
        lessons: [
          { title: 'Prompt สำหรับ Coding', durationSec: 840, isPreview: false },
          { title: 'ตรวจสอบและวัดผลคำตอบ', durationSec: 660, isPreview: false },
        ],
      },
    ],
  },
] as const;

const BundleSeed = [
  {
    slug: 'bundle-liff-launch-kit',
    title: 'ชุดสุดคุ้ม: LINE LIFF Launch Kit',
    description:
      'รวม E-Book และคอร์สออนไลน์สำหรับสร้าง LINE LIFF Storefront ตั้งแต่พื้นฐานจนขึ้น Production ในราคาชุดประหยัด',
    cover: '/covers/bundle-liff-launch-kit.svg',
    price: 2990,
    discountPrice: 2190,
    rating: 4.9,
    soldCount: 41,
    featured: true,
    childSlugs: ['ebook-line-liff-reader', 'course-line-liff-fullstack'],
  },
] as const;

const BANNERS = [
  {
    id: '00000000-0000-4000-8000-00000000b001',
    title: 'ยินดีต้อนรับสู่ Ebookline',
    imageUrl: `${PUBLIC_BASE}/banners/welcome.svg`,
    targetUrl: '/catalog',
    displayOrder: 1,
  },
] as const;

async function main(): Promise<void> {
  const tenant = await prisma.tenant.upsert({
    where: { slug: TENANT_SLUG },
    update: { name: 'Ebookline Default Tenant', status: 'ACTIVE', primaryColor: '#00C300', isActive: true },
    create: { slug: TENANT_SLUG, name: 'Ebookline Default Tenant', status: 'ACTIVE', primaryColor: '#00C300', isActive: true },
  });

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: 'SUPER_ADMIN', displayName: 'Platform Admin', tenantId: tenant.id },
    create: { email: ADMIN_EMAIL, role: 'SUPER_ADMIN', displayName: 'Platform Admin', tenantId: tenant.id },
  });

  const seller = await prisma.user.upsert({
    where: { email: SELLER_EMAIL },
    update: { role: 'SELLER', displayName: 'Ebookline Studio', tenantId: tenant.id },
    create: { email: SELLER_EMAIL, role: 'SELLER', displayName: 'Ebookline Studio', tenantId: tenant.id },
  });

  const ebookCategory = await prisma.category.upsert({
    where: { slug: 'ebooks' },
    update: { tenantId: tenant.id, name: 'อีบุ๊ก', description: 'หนังสืออิเล็กทรอนิกส์ (E-Book)' },
    create: { slug: 'ebooks', name: 'อีบุ๊ก', description: 'หนังสืออิเล็กทรอนิกส์ (E-Book)', tenantId: tenant.id },
  });

  const courseCategory = await prisma.category.upsert({
    where: { slug: 'courses' },
    update: { tenantId: tenant.id, name: 'คอร์สเรียน', description: 'คอร์สเรียนออนไลน์และวิดีโอบทเรียน' },
    create: { slug: 'courses', name: 'คอร์สเรียน', description: 'คอร์สเรียนออนไลน์และวิดีโอบทเรียน', tenantId: tenant.id },
  });

  const extraCategories = [
    { slug: 'tech-ai', name: 'เทคโนโลยี & AI', description: 'E-Book และคอร์สสายเทคโนโลยี AI และการเขียนโปรแกรม' },
    { slug: 'business', name: 'ธุรกิจ & การตลาด', description: 'กลยุทธ์ธุรกิจ การขาย และอสังหาริมทรัพย์' },
    { slug: 'psychology', name: 'จิตวิทยา & พัฒนาตัวเอง', description: 'Mindset, NLP และ Productivity' },
    { slug: 'bundles', name: 'ชุดสุดคุ้ม', description: 'รวม E-Book และคอร์สในราคาประหยัด' },
  ] as const;
  const categoryBySlug = new Map<string, string>([
    ['ebooks', ebookCategory.id],
    ['courses', courseCategory.id],
  ]);
  for (const category of extraCategories) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { tenantId: tenant.id, name: category.name, description: category.description },
      create: { slug: category.slug, name: category.name, description: category.description, tenantId: tenant.id },
    });
    categoryBySlug.set(category.slug, row.id);
  }

  for (const banner of BANNERS) {
    await prisma.banner.upsert({
      where: { id: banner.id },
      update: { tenantId: tenant.id, title: banner.title, imageUrl: banner.imageUrl, targetUrl: banner.targetUrl, displayOrder: banner.displayOrder, isActive: true },
      create: { id: banner.id, tenantId: tenant.id, title: banner.title, imageUrl: banner.imageUrl, targetUrl: banner.targetUrl, displayOrder: banner.displayOrder, isActive: true },
    });
  }

  const productIds: string[] = [];
  const productIdBySlug = new Map<string, string>();

  const mapCategory = async (productId: string, slug: string): Promise<void> => {
    const categoryId = categoryBySlug.get(slug);
    if (!categoryId) return;
    await prisma.productCategoryMap.upsert({
      where: { productId_categoryId: { productId, categoryId } },
      update: {},
      create: { productId, categoryId },
    });
  };

  for (const book of EBookSeed) {
    const product = await prisma.product.upsert({
      where: { slug: book.slug },
      update: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: book.title,
        description: book.description,
        coverImageUrl: `${PUBLIC_BASE}${book.cover}`,
        productType: 'EBOOK',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: book.featured,
        price: book.price,
        discountPrice: book.discountPrice,
        ratingAverage: book.rating,
        soldCount: book.soldCount,
        deletedAt: null,
      },
      create: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: book.title,
        slug: book.slug,
        description: book.description,
        coverImageUrl: `${PUBLIC_BASE}${book.cover}`,
        productType: 'EBOOK',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: book.featured,
        price: book.price,
        discountPrice: book.discountPrice,
        ratingAverage: book.rating,
        soldCount: book.soldCount,
      },
    });
    productIds.push(product.id);
    productIdBySlug.set(book.slug, product.id);

    await prisma.ebookDetail.upsert({
      where: { productId: product.id },
      update: {
        totalPages: book.totalPages,
        previewPages: book.previewPages,
        storagePathR2: `vault/ebooks/${book.slug}/source.pdf`,
        fileHash: sha256(book.slug),
      },
      create: {
        productId: product.id,
        totalPages: book.totalPages,
        previewPages: book.previewPages,
        storagePathR2: `vault/ebooks/${book.slug}/source.pdf`,
        fileHash: sha256(book.slug),
      },
    });

    await prisma.productCategoryMap.upsert({
      where: { productId_categoryId: { productId: product.id, categoryId: ebookCategory.id } },
      update: {},
      create: { productId: product.id, categoryId: ebookCategory.id },
    });
    if (book.slug === 'ebook-digital-business-growth') await mapCategory(product.id, 'business');
    else if (book.slug === 'ebook-mindset-psychology') await mapCategory(product.id, 'psychology');
    else await mapCategory(product.id, 'tech-ai');
  }

  for (const course of CourseSeed) {
    const product = await prisma.product.upsert({
      where: { slug: course.slug },
      update: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: course.title,
        description: course.description,
        coverImageUrl: `${PUBLIC_BASE}${course.cover}`,
        productType: 'ELEARNING_COURSE',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: course.featured,
        price: course.price,
        discountPrice: course.discountPrice,
        ratingAverage: course.rating,
        soldCount: course.soldCount,
        deletedAt: null,
      },
      create: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        coverImageUrl: `${PUBLIC_BASE}${course.cover}`,
        productType: 'ELEARNING_COURSE',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: course.featured,
        price: course.price,
        discountPrice: course.discountPrice,
        ratingAverage: course.rating,
        soldCount: course.soldCount,
      },
    });
    productIds.push(product.id);
    productIdBySlug.set(course.slug, product.id);

    const detail = await prisma.courseDetail.upsert({
      where: { productId: product.id },
      update: { totalHours: course.totalHours },
      create: { productId: product.id, totalHours: course.totalHours },
    });

    for (const [index, section] of course.sections.entries()) {
      const sectionOrder = index + 1;
      const row = await prisma.courseSection.upsert({
        where: { courseId_sectionOrder: { courseId: detail.id, sectionOrder } },
        update: { title: section.title },
        create: { courseId: detail.id, sectionOrder, title: section.title },
      });
      // Lessons have no natural unique key: replace the section's lessons.
      await prisma.courseLesson.deleteMany({ where: { sectionId: row.id } });
      await prisma.courseLesson.createMany({
        data: section.lessons.map((lesson, lessonIndex) => ({
          sectionId: row.id,
          lessonOrder: lessonIndex + 1,
          title: lesson.title,
          videoHlsUrl: `https://cdn.example.com/hls/${course.slug}/${sectionOrder}-${lessonIndex + 1}/index.m3u8`,
          durationSec: lesson.durationSec,
          isPreview: lesson.isPreview,
        })),
      });
    }

    await prisma.productCategoryMap.upsert({
      where: { productId_categoryId: { productId: product.id, categoryId: courseCategory.id } },
      update: {},
      create: { productId: product.id, categoryId: courseCategory.id },
    });
    await mapCategory(product.id, 'tech-ai');
  }

  for (const bundle of BundleSeed) {
    const product = await prisma.product.upsert({
      where: { slug: bundle.slug },
      update: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: bundle.title,
        description: bundle.description,
        coverImageUrl: `${PUBLIC_BASE}${bundle.cover}`,
        productType: 'HYBRID_BUNDLE',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: bundle.featured,
        price: bundle.price,
        discountPrice: bundle.discountPrice,
        ratingAverage: bundle.rating,
        soldCount: bundle.soldCount,
        deletedAt: null,
      },
      create: {
        tenantId: tenant.id,
        sellerId: seller.id,
        title: bundle.title,
        slug: bundle.slug,
        description: bundle.description,
        coverImageUrl: `${PUBLIC_BASE}${bundle.cover}`,
        productType: 'HYBRID_BUNDLE',
        status: 'PUBLISHED',
        isPublished: true,
        isFeatured: bundle.featured,
        price: bundle.price,
        discountPrice: bundle.discountPrice,
        ratingAverage: bundle.rating,
        soldCount: bundle.soldCount,
      },
    });
    productIds.push(product.id);
    productIdBySlug.set(bundle.slug, product.id);
    await mapCategory(product.id, 'bundles');
    for (const childSlug of bundle.childSlugs) {
      const childProductId = productIdBySlug.get(childSlug);
      if (!childProductId) continue;
      await prisma.bundleItem.upsert({
        where: {
          parentBundleId_childProductId: { parentBundleId: product.id, childProductId },
        },
        update: {},
        create: { parentBundleId: product.id, childProductId },
      });
    }
  }

  // Give the demo accounts access to every seeded product.
  for (const userId of [admin.id, seller.id]) {
    for (const productId of productIds) {
      await prisma.entitlement.upsert({
        where: { userId_productId: { userId, productId } },
        update: {},
        create: { userId, productId, accessType: 'FULL_PURCHASE' },
      });
    }
  }

  console.log(
    `[seed:demo] tenant=${tenant.slug} admin=${ADMIN_EMAIL} seller=${SELLER_EMAIL} products=${productIds.length}`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('[seed:demo] failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
