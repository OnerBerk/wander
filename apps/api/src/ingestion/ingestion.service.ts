import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '../redis/redis.service';
import { ParisEventsService } from '../paris-events/paris-events.service';
import { EventsCatalogService } from '../paris-events/events-catalog.service';
import { SitemapService } from '../sitemap/sitemap.service';
import { eventUrl } from '../sitemap/event-url';
import { IndexNowService } from '../indexnow/indexnow.service';
import { IDF_ZONES } from '../geo-zones/idf/idf.zones';
import { EventData } from '@wander/types';

const PERIODS = ['week', 'all'] as const;
const STAGING_KEY = 'events:en-cours';
const ACTIVE_KEY = 'events:actifs';
const DELAY_BETWEEN_REQUESTS_MS = 5000;

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly parisEventsService: ParisEventsService,
    private readonly eventsCatalog: EventsCatalogService,
    private readonly sitemapService: SitemapService,
    private readonly indexNowService: IndexNowService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM, {
    name: 'ingestion',
    timeZone: 'Europe/Paris',
    disabled: process.env.NODE_ENV !== 'production',
  })
  async runIngestion(): Promise<void> {
    this.logger.log('🚀 Ingestion démarrée');

    const eventsMap = new Map<string, EventData>();
    let hasError = false;

    for (const zone of IDF_ZONES) {
      for (const period of PERIODS) {
        try {
          const events = await this.parisEventsService.fetchEventsByZone(zone.lat, zone.lng, zone.radiusKm, period);

          for (const event of events) {
            eventsMap.set(event.id, event);
          }

          this.logger.log(`✅ ${zone.label} [${period}] — ${events.length} events`);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(`❌ ${zone.label} [${period}] — ${message}`);
          hasError = true;
        }

        await this.delay(DELAY_BETWEEN_REQUESTS_MS);
      }
    }

    if (hasError) {
      this.logger.warn('⚠️ Ingestion terminée avec des erreurs — base non mise à jour');
      return;
    }

    const events = Array.from(eventsMap.values());

    try {
      const previousEvents = await this.loadPreviousEvents();
      await this.redisService.setPersist(STAGING_KEY, events);
      await this.redisService.rename(STAGING_KEY, ACTIVE_KEY);
      await this.eventsCatalog.invalidate();
      await this.sitemapService.invalidate();
      this.logger.log(`💾 Ingestion terminée — ${events.length} events uniques en base`);
      await this.indexNowService.notify(this.changedUrls(previousEvents, events));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`❌ Échec du swap Redis — ${message}`);
    }
  }

  /** Catalogue de la veille : la copie mémoire, rechargée par chaque ingestion. Redis seulement si elle est vide (redémarrage). */
  private async loadPreviousEvents(): Promise<EventData[]> {
    const inMemory = this.eventsCatalog.peek();
    return inMemory.length > 0 ? inMemory : this.eventsCatalog.getAll();
  }

  /** URLs nouvelles + URLs disparues. Rien si la veille est inconnue, pour ne pas soumettre tout le site. */
  private changedUrls(previousEvents: EventData[], events: EventData[]): string[] {
    if (previousEvents.length === 0) return [];

    const previousUrls = new Set(previousEvents.map(eventUrl));
    const nextUrls = new Set(events.map(eventUrl));
    const added = [...nextUrls].filter((url) => !previousUrls.has(url));
    const removed = [...previousUrls].filter((url) => !nextUrls.has(url));
    return [...added, ...removed];
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
