'use client';

import { SearchField } from '@sk-web-gui/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PLACE_SEARCH } from './origo/origo-config';
import { type SearchHit, searchPlaces } from './origo/place-search';

/** Wait after the last keystroke before searching, so typing a word sends one search, not one per letter. */
const DEBOUNCE_MS = 300;

type SearchState = 'idle' | 'searching' | 'done' | 'failed';

/** Searches as the text changes; a search still running when the text changes again is cancelled. */
const usePlaceSearch = (text: string) => {
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [state, setState] = useState<SearchState>('idle');

  useEffect(() => {
    if (text.trim().length < PLACE_SEARCH.minLength) {
      setHits([]);
      setState('idle');
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState('searching');
      searchPlaces(text, controller.signal)
        .then((found) => {
          setHits(found);
          setState('done');
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.warn('Place search failed.', error);
          setHits([]);
          setState('failed');
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  return { hits, state };
};

interface PlaceSearchProps {
  /** A hit picked from the list. */
  onPick: (hit: SearchHit) => void;
}

/**
 * Search field for an address, a property or a place name in the municipality, with the hits as suggestions. Made to
 * lie over the map (see `OrigoMap`'s `overlay`): a shadow sets it off from the map like the map's own buttons, and the
 * list is capped to fit inside the map box, which clips it, at the map's least height.
 */
const PlaceSearch = ({ onPick }: PlaceSearchProps) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const { hits, state } = usePlaceSearch(text);

  const statusText =
    state === 'failed' ? t('supporterrand:place.search_failed')
    : state === 'done' && hits.length === 0 ? t('supporterrand:place.search_no_hits')
    : null;

  return (
    <div className="flex flex-col gap-4">
      {/* The pick is read here: the list reports the option's value (the hit's key), the input only its text. */}
      <SearchField.Suggestions
        autofilter={false}
        onSelect={(event) => {
          const picked = hits.find(({ key }) => key === event.target.value);
          if (picked) onPick(picked);
        }}
      >
        <SearchField.SuggestionsInput
          className="shadow-lg"
          value={text}
          aria-label={t('supporterrand:place.search_label')}
          placeholder={t('supporterrand:place.search_placeholder')}
          showSearchButton={false}
          onChange={(event) => {
            setText(event.target.value);
          }}
          onReset={() => {
            setText('');
          }}
        />
        {/* The list only takes in new options as the text changes; hits arrive after it, so a new set remounts it. */}
        <SearchField.SuggestionsList
          key={hits.map(({ key }) => key).join()}
          className="!max-h-[28rem] overflow-y-auto shadow-lg"
        >
          {hits.map((hit) => {
            const kindLabel = t(`supporterrand:place.search_kind_${hit.kind}`);
            return (
              // An option takes plain text only, so the kind goes in it after the name.
              <SearchField.SuggestionsOption key={hit.key} value={hit.key}>
                {`${hit.label} (${kindLabel})`}
              </SearchField.SuggestionsOption>
            );
          })}
        </SearchField.SuggestionsList>
      </SearchField.Suggestions>
      {/* Always there, so a screen reader hears the text when it comes; only drawn when it has some. */}
      <output
        className={`block self-start rounded-lg bg-background-content px-12 py-4 text-small shadow-lg ${statusText ? '' : 'sr-only'}`}
      >
        {statusText}
      </output>
    </div>
  );
};

export default PlaceSearch;
