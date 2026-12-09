import { EventData, EventTag } from '@wander/types';

export const SITE_ORIGIN = 'https://www.wandercity.fr';

const TAG_LABELS: { value: EventTag; label: string }[] = [
  { value: 'Art contemporain', label: 'Art' },
  { value: 'Théâtre', label: 'Théâtre' },
  { value: 'Enfants', label: 'Enfants' },
  { value: 'Brocante', label: 'Brocante' },
  { value: 'Photo', label: 'Photo' },
  { value: 'Santé', label: 'Santé' },
  { value: 'Street-art', label: 'Street-art' },
  { value: 'Concert', label: 'Concert' },
  { value: 'Expo', label: 'Expo' },
  { value: 'Festival', label: 'Festival' },
  { value: 'Gourmand', label: 'Gourmand' },
  { value: 'Histoire', label: 'Histoire' },
  { value: 'Littérature', label: 'Littérature' },
  { value: 'Loisirs', label: 'Loisirs' },
  { value: 'Nature', label: 'Nature' },
  { value: 'Spectacle musical', label: 'Musique' },
  { value: 'BD', label: 'BD' },
  { value: 'Sciences', label: 'Sciences' },
  { value: 'Sport', label: 'Sport' },
  { value: 'Conférence', label: 'Conférence' },
];

function slugify(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return slug || 'event';
}

/** Doit rester identique à `eventPath` de apps/web/src/utils/event-path.ts (URL canonique servie par Vercel). */
export function eventPath(event: Pick<EventData, 'id' | 'title' | 'tags'>): string {
  const option = TAG_LABELS.find((item) => event.tags.includes(item.value));
  const categorie = slugify(option?.label ?? 'autre');
  return `/event/${categorie}/${slugify(event.title)}/${event.id}`;
}

export function eventUrl(event: Pick<EventData, 'id' | 'title' | 'tags'>): string {
  return `${SITE_ORIGIN}${eventPath(event)}`;
}
