import { useEvent } from '@/api/features/events/useEvent';
import { useRelatedEvents } from '@/api/features/events/useRelatedEvents';
import AddToCalendar from '@/components/events/add-to-calendar';
import RelatedEvents from '@/components/events/related-events';
import { loadMetroStationsData } from '@/components/map/metro-geojson';
import { metroIconByLine, rerIconByLine } from '@/components/modals/utils';
import PageLoader from '@/ui-components/page-loader';
import PageMessage from '@/ui-components/page-message';
import { eventBackPath, eventPath } from '@/utils/event-path';
import {
  findNearestStations,
  formatDateRange,
  formatDistance,
  formatEventPrice,
  formatEventTime,
} from '@/utils/event-details';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Home, MapPin, Ticket, TreePine } from 'lucide-react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import form from '@/assets/icons/form.svg';
import formWhite from '@/assets/icons/form-white.svg';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import EventTagIcons from '@/components/modals/event-tag-icons';
import SeoMetadata from '@/components/seo/seo-metadata';
import { buildEventSeo } from '@/utils/event-seo';

const priceParts = (text: string) =>
  text.split(/(https?:\/\/\S+)/).map((part, index) =>
    part.startsWith('http') ? (
      <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-blue-700 underline">
        {part}
      </a>
    ) : (
      <span key={index}>{part}</span>
    ),
  );

const lineIcons = (lines: string[], icons: Record<string, string>) => {
  if (lines.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1">
      {lines.map((line) =>
        icons[line.toUpperCase()] ? (
          <img
            key={line}
            src={icons[line.toUpperCase()]}
            alt={`Ligne ${line}`}
            className="h-6 w-6 object-contain md:h-8 md:w-8"
          />
        ) : (
          <span key={line} className="text-wander-black font-semibold">
            {line}
          </span>
        ),
      )}
    </div>
  );
};

const EventDetailsPage = () => {
  const { id } = useParams<{ id: string }>();
  const { pathname, state } = useLocation();
  const backTo = eventBackPath(state);
  const { data: event, isPending } = useEvent(id);
  const { data: relatedEvents = [] } = useRelatedEvents(event ? id : undefined);
  const mainRef = useRef<HTMLElement>(null);
  const spotMapRef = useRef<HTMLDivElement>(null);
  const { data: metroData } = useQuery({
    queryKey: ['metro-stations'],
    queryFn: loadMetroStationsData,
    staleTime: Infinity,
  });

  const spotLat = event?.location.lat;
  const spotLng = event?.location.lng;

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    if (!spotMapRef.current || spotLat == null || spotLng == null) return;

    let spotMap: maplibregl.Map | null = null;
    try {
      spotMap = new maplibregl.Map({
        container: spotMapRef.current,
        style: `https://api.maptiler.com/maps/topo-v4/style.json?key=${import.meta.env.VITE_MAPTILER_KEY}`,
        center: [spotLng, spotLat],
        zoom: 13,
        interactive: false,
        attributionControl: false,
      });
      new maplibregl.Marker({ color: '#cc4b10' }).setLngLat([spotLng, spotLat]).addTo(spotMap);
    } catch {
      return;
    }

    return () => spotMap?.remove();
  }, [pathname, spotLat, spotLng]);

  if (event && pathname !== eventPath(event)) {
    return <Navigate to={eventPath(event)} replace state={state} />;
  }

  if (isPending) return <PageLoader to={backTo} />;
  if (!event) {
    return (
      <>
        <SeoMetadata
          title="Événement terminé | Wander"
          description="Cet événement n'est plus disponible sur Wander."
          noIndex
        />
        <PageMessage title="Événement terminé" to={backTo} linkLabel="Retour" />
      </>
    );
  }

  const seo = buildEventSeo(event);
  const addressLine = `${event.addressStreet}, ${event.addressZipcode} ${event.addressCity}`;
  const mapsUrl = `https://www.google.com/maps?q=${event.location.lat},${event.location.lng}`;
  const dateLabel = formatDateRange(event.dateStart, event.dateEnd);
  const timeLabel = formatEventTime(event.dateStart);
  const price = formatEventPrice(event.priceType, event.priceDetail);
  const stops = findNearestStations(event.location, metroData?.stationsById.values() ?? []);
  const bg = { backgroundImage: `url(${event.coverUrl})` };
  const bloc = ' bg-cover bg-center md:bg-fixed';
  const veil =
    'relative min-h-0 flex-1 overflow-y-auto rounded-xl bg-wander-crem/67 p-4 backdrop-blur-sm scrollbar-hidden';

  return (
    <main ref={mainRef} className="bg-wander-crem flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3">
      <SeoMetadata
        title={seo.title}
        description={seo.description}
        canonicalPath={seo.canonicalPath}
        imagePath={seo.imageUrl}
        imageAlt={seo.imageAlt}
        ogType="article"
        twitterCard={seo.twitterCard}
        jsonLd={seo.jsonLd}
      />
      <Link to={backTo} aria-label="Retour" className="mb-4 inline-flex w-fit items-center gap-2 text-sm md:text-base">
        <ArrowLeft className="h-4 w-4 md:h-5 md:w-5" />
        Retour
      </Link>
      <div className="mx-auto w-full md:h-[80vh] md:w-[75vw] md:shrink-0" style={{ containerType: 'size' }}>
        <div className="grid w-full grid-cols-1 gap-4 md:h-[80vh] md:grid-cols-3 md:grid-rows-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="relative flex min-h-96 flex-col overflow-hidden p-5 md:col-span-2 md:row-span-2 md:h-full md:min-h-0 xl:p-25">
            <div className={`${bloc} absolute inset-0 brightness-150 grayscale-80`} style={bg} />
            <img src={form} alt="" className="absolute top-4 left-4 z-10 h-8 w-8 md:h-11 md:w-11" />
            <div className={veil}>
              <p
                className="text-wander-black max-w-5xl text-justify text-sm font-medium **:text-sm sm:text-sm sm:**:text-sm md:text-lg md:**:text-lg lg:text-2xl lg:**:text-2xl"
                dangerouslySetInnerHTML={{ __html: event.description ?? '' }}
              />
            </div>
            <div className="absolute right-3 bottom-3 z-10 md:right-6 md:bottom-6">
              <EventTagIcons tags={event.tags} iconClassName="h-10 w-10 shrink-0 object-contain md:h-14 md:w-14" />
            </div>
          </div>
          <div className="relative order-first flex min-h-48 flex-col overflow-hidden p-5 md:order-none md:h-full md:min-h-0">
            <div className={`${bloc} absolute inset-0 brightness-125 grayscale`} style={bg} />
            <img src={formWhite} alt="" className="absolute right-4 bottom-4 z-10 h-8 w-8 md:h-11 md:w-11" />
            <div className={`${veil} grid grid-rows-[1fr_auto_1fr]`}>
              <div className="text-wander-black flex w-full flex-col text-left">
                {dateLabel ? (
                  <p className="w-full text-sm font-bold sm:text-sm md:text-base lg:text-xl">{dateLabel}</p>
                ) : null}
                {timeLabel ? (
                  <p className="w-full text-sm font-bold sm:text-sm md:text-base lg:text-xl">{timeLabel}</p>
                ) : null}
                <p className="w-full text-sm font-bold sm:text-sm md:text-base lg:text-xl">{event.addressName}</p>
              </div>
              <h1 className="text-wander-black relative max-w-md text-left text-xl font-bold sm:text-lg md:text-2xl lg:text-4xl">
                {event.title}
              </h1>
              <div />
            </div>
          </div>
          <div className="relative flex flex-col overflow-hidden p-5 md:h-full md:min-h-0">
            <div className={`${bloc} absolute inset-0 brightness-125 grayscale-20`} style={bg} />
            <div className={`${veil} text-wander-black flex flex-col gap-3 pb-20`}>
              <p className="text-lg font-bold">Infos pratiques</p>
              <p className="w-full font-bold">{event.addressName}</p>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-wander-text flex items-start gap-2 font-semibold underline"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                {addressLine}
              </a>
              <div
                ref={spotMapRef}
                className="h-28 w-full overflow-hidden rounded-xl mask-[linear-gradient(to_right,transparent,black_3px,black_calc(100%-3px),transparent),linear-gradient(to_bottom,transparent,black_3px,black_calc(100%-3px),transparent)] mask-intersect [&_.maplibregl-ctrl-logo]:hidden [&_canvas]:grayscale"
              />
              {price ? (
                <p className="flex gap-2 font-bold">
                  <Ticket className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Entrée : {priceParts(price)}</span>
                </p>
              ) : null}
              <p className="flex gap-2 font-bold">
                {event.isIndoor ? <Home className="h-4 w-4 shrink-0" /> : <TreePine className="h-4 w-4 shrink-0" />}
                {event.isIndoor ? 'En intérieur' : 'En extérieur'}
              </p>
              {stops.length > 0 ? <p className="items-left flex gap-2 text-lg font-bold">Transport</p> : null}
              {stops.map((stop) => (
                <div key={stop.id}>
                  <p className="mb-2 font-medium">
                    {stop.name}
                    <span>{` — ${formatDistance(stop.meters)}`}</span>
                  </p>
                  {lineIcons(stop.metroLines, metroIconByLine)}
                  {lineIcons(stop.rerLines, rerIconByLine)}
                </div>
              ))}
              <div className="absolute top-3 right-3 z-10">
                <AddToCalendar event={event} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <RelatedEvents events={relatedEvents} from={backTo} />
    </main>
  );
};

export default EventDetailsPage;
