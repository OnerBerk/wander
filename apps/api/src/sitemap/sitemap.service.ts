import { Injectable } from '@nestjs/common';
import { EventData } from '@wander/types';
import { RedisService } from '../redis/redis.service';
import { EventsCatalogService } from '../paris-events/events-catalog.service';
import { eventUrl, SITE_ORIGIN } from './event-url';

const SITEMAP_REDIS_KEY = 'sitemap:xml';
const SITEMAP_TTL_SECONDS = 12 * 60 * 60;
const SITEMAP_URL_LIMIT = 50_000;

const STATIC_PAGES: { path: string; changefreq: string; priority: string }[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/map', changefreq: 'weekly', priority: '0.8' },
];

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildSitemap(events: EventData[]): string {
  const staticUrls = STATIC_PAGES.map(
    (page) =>
      `  <url>\n    <loc>${SITE_ORIGIN}${page.path}</loc>\n    <changefreq>${page.changefreq}</changefreq>\n    <priority>${page.priority}</priority>\n  </url>`,
  );
  const eventUrls = events.slice(0, SITEMAP_URL_LIMIT - STATIC_PAGES.length).map((event) => {
    const loc = escapeXml(eventUrl(event));
    return `  <url>\n    <loc>${loc}</loc>\n  </url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticUrls, ...eventUrls].join('\n')}\n</urlset>\n`;
}

@Injectable()
export class SitemapService {
  constructor(
    private readonly redisService: RedisService,
    private readonly eventsCatalog: EventsCatalogService,
  ) {}

  async getSitemap(): Promise<string> {
    const cached = await this.redisService.get<string>(SITEMAP_REDIS_KEY);
    if (cached) return cached;

    const events = await this.eventsCatalog.getAll();
    const xml = buildSitemap(events ?? []);
    if (events?.length) {
      await this.redisService.set(SITEMAP_REDIS_KEY, xml, SITEMAP_TTL_SECONDS);
    }
    return xml;
  }

  async invalidate(): Promise<void> {
    await this.redisService.del(SITEMAP_REDIS_KEY);
  }
}
