import {EventPeriod, EventTag} from '@wander/types';
import {create} from 'zustand';
import {persist} from 'zustand/middleware';

export type PriceFilter = 'all' | 'free' | 'paid';

interface FilterStore {
  eventPeriod: EventPeriod;
  setEventPeriod: (period: EventPeriod) => void;
  eventPrice: PriceFilter;
  setEventPrice: (price: PriceFilter) => void;
  eventCategory: EventTag[] | undefined;
  setEventCategory: (categories: EventTag[] | undefined) => void;
  eventsEnabled: boolean;
  setEventsEnabled: (enabled: boolean) => void;
}

const useFilterStore = create<FilterStore>()(
  persist(
    (set) => ({
      eventPeriod: 'week',
      setEventPeriod: (period) => set({eventPeriod: period}),
      eventPrice: 'all',
      setEventPrice: (eventPrice) => set({eventPrice}),
      eventCategory: undefined,
      setEventCategory: (categories) => set({eventCategory: categories}),
      eventsEnabled: true,
      setEventsEnabled: (eventsEnabled) => set({eventsEnabled}),
    }),
    {
      name: 'wander-filters',
      version: 3,
      migrate: (persistedState, version) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState as FilterStore;
        const state = {...(persistedState as object), eventPrice: 'all' as const};
        if (version < 2) return {...state, eventsEnabled: true} as FilterStore;
        return state as FilterStore;
      },
    }
  )
);

export default useFilterStore;
