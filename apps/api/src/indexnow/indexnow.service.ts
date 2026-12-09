import { Injectable, Logger } from '@nestjs/common';
import { HttpClientService } from '../http-client/http-client.service';
import { SITE_ORIGIN } from '../sitemap/event-url';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
/** Publique par conception : servie à la racine du site par apps/web/public/<clé>.txt. */
const INDEXNOW_KEY = '20998e0e90d94647a640b3adb6241a17';
const MAX_URLS_PER_REQUEST = 10_000;
const TIMEOUT_MS = 10_000;

/**
 * Prévient Bing (et les autres moteurs IndexNow) des URLs ajoutées ou disparues.
 * Notification sortante, rien n'est lu : pas de cache Redis.
 * Ne lève jamais d'erreur, pour ne pas faire échouer l'ingestion.
 */
@Injectable()
export class IndexNowService {
  private readonly logger = new Logger(IndexNowService.name);

  constructor(private readonly httpClient: HttpClientService) {}

  async notify(urls: string[]): Promise<void> {
    if (urls.length === 0 || process.env.NODE_ENV !== 'production') return;

    const urlList = urls.slice(0, MAX_URLS_PER_REQUEST);
    try {
      await this.httpClient.post(
        INDEXNOW_ENDPOINT,
        {
          host: new URL(SITE_ORIGIN).host,
          key: INDEXNOW_KEY,
          keyLocation: `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`,
          urlList,
        },
        TIMEOUT_MS,
      );
      this.logger.log(`📣 IndexNow : ${urlList.length} URLs envoyées`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(`⚠️ IndexNow a échoué — ${message}`);
    }
  }
}
