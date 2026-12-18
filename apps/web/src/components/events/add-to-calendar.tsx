import appleIcon from '@/assets/agenda/icons8-calendrier-pomme-96.png';
import googleIcon from '@/assets/agenda/icons8-calendrier-google-96.png';
import { EventData } from '@wander/types';
import { DateTime } from 'luxon';

interface AddToCalendarProps {
  event: EventData;
}

const safe = (value: string): string => value.replace(/[\\,;\r\n]/g, ' ');

const plain = (value: string | null): string =>
  safe(value?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500) ?? '');

const placeOf = (event: EventData): string =>
  safe([event.addressName, event.addressStreet, `${event.addressZipcode} ${event.addressCity}`].filter(Boolean).join(', '));

const datesOf = (event: EventData): { allDay: boolean; start: string; end: string } | null => {
  const raw = DateTime.fromISO(event.dateStart);
  if (!raw.isValid) return null;

  const start = raw.setZone('Europe/Paris');
  const end = DateTime.fromISO(event.dateEnd).setZone('Europe/Paris');
  const allDay = raw.hour === 0 && raw.minute === 0;

  if (allDay) {
    const last = (end.isValid ? end : start).startOf('day').plus({ days: 1 });
    return { allDay, start: start.toFormat('yyyyMMdd'), end: last.toFormat('yyyyMMdd') };
  }

  const finish = end.isValid && end > start ? end : start.plus({ hours: 2 });
  const stamp = (date: DateTime) => date.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
  return { allDay, start: stamp(start), end: stamp(finish) };
};

const googleUrl = (event: EventData): string | null => {
  const when = datesOf(event);
  if (!when) return null;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${when.start}/${when.end}`,
    details: plain(event.description),
    location: placeOf(event),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

const saveApple = (event: EventData): void => {
  const when = datesOf(event);
  if (!when) return;

  const start = when.allDay ? `DTSTART;VALUE=DATE:${when.start}` : `DTSTART:${when.start}`;
  const end = when.allDay ? `DTEND;VALUE=DATE:${when.end}` : `DTEND:${when.end}`;
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wander//FR',
    'BEGIN:VEVENT',
    `UID:${event.id}@wander`,
    `DTSTAMP:${DateTime.utc().toFormat("yyyyMMdd'T'HHmmss'Z'")}`,
    start,
    end,
    `SUMMARY:${safe(event.title)}`,
    `LOCATION:${placeOf(event)}`,
    `DESCRIPTION:${plain(event.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'evenement.ics';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const AddToCalendar = ({ event }: AddToCalendarProps) => {
  const href = googleUrl(event);
  if (!href) return null;

  return (
    <div className="flex items-center gap-1.5">
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Google Calendar" className="cursor-pointer">
        <img src={googleIcon} alt="" className="h-12 w-12" />
      </a>
      <button type="button" onClick={() => saveApple(event)} aria-label="Calendrier Apple" className="cursor-pointer">
        <img src={appleIcon} alt="" className="h-12 w-12" />
      </button>
    </div>
  );
};

export default AddToCalendar;
