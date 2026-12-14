'use client';

import type BaseEvent from 'ol/events/Event';
import type Geometry from 'ol/geom/Geometry';
import type MultiPolygon from 'ol/geom/MultiPolygon';
import type Polygon from 'ol/geom/Polygon';
import type OlMap from 'ol/Map';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { type SelectedFeature, watchSelection } from './map-selection';
import { addMunicipalityBoundary, isWithinExtent } from './municipality-boundary';
import type { MapCoordinate, MapExtent, MapLocation, OrigoOlNamespace, ShownPlace } from './origo.types';
import { ORIGO_CONFIG, ORIGO_TARGET_ID, PROJECTION } from './origo-config';
import { loadOrigo } from './origo-loader';
import {
  createOverlayLayer,
  highlightStyle,
  locationMarkerStyle,
  OVERLAY_Z_INDEX,
  userPositionStyle,
} from './overlay-layers';
import { fetchPropertyAreas, findPropertyId, type SearchHit } from './place-search';
import { addMultiselect, isClickSelecting, locateUserOnce, removeDefaultControls } from './viewer-setup';

interface UseOrigoMapOptions {
  /** A location picked by clicking the map (or "use my position"); it gets a marker. */
  onLocationChange?: (location: MapLocation) => void;
  /** Features picked with the click popup or the multiselect tools. */
  onSelectionChange?: (features: SelectedFeature[]) => void;
  /** Id of a selected feature (as in `onSelectionChange`) to outline in the map, or null for none. */
  highlightedId?: string | null;
  /** The selected feature under the pointer, by id; null when the pointer leaves it. Reported on change only. */
  onHoverChange?: (id: string | null) => void;
  /**
   * A map to look at only: nothing in it can be picked or selected, and it does not go to the user's position. Fixed
   * for the life of the map.
   */
  viewOnly?: boolean;
  /** A place to mark and fit the view to: its property outlined, its point marked. */
  shownPlace?: ShownPlace;
}

/** How far the shown place's property has come: looked up, outlined, or not found. `none` when it has none. */
type PropertyLookup = 'none' | 'loading' | 'found' | 'missing';

/** A built map and what the hook needs from it after it has loaded. */
interface MapRuntime {
  ol: OrigoOlNamespace;
  map: OlMap;
  /** Null until the outline has loaded; checks fall back to the bounding box until then. */
  municipality: MultiPolygon | null;
  userPosition: MapCoordinate | null;
  showLocationMarker: (geometry: Geometry | undefined) => void;
  showHighlight: (geometry: Geometry | undefined) => void;
  showPlaceOutline: (geometry: Geometry | undefined) => void;
  geometryOf: (id: string) => Geometry | undefined;
  idAt: (coordinate: MapCoordinate) => string | null;
}

/** Space around a property the view is fitted to, in pixels (top, right, bottom, left): clear of the map's buttons. */
const PROPERTY_FIT_PADDING = [80, 64, 48, 64];

/** How long going to a search hit takes; OpenLayers' default for an animation. */
const SEARCH_GO_TO_DURATION_MS = 1000;
/** How long fitting the view to a selected property takes. */
const SELECTION_FIT_DURATION_MS = 300;

const isWithinMunicipality = ({ municipality }: MapRuntime, coordinate: MapCoordinate) =>
  municipality?.intersectsCoordinate(coordinate) ?? isWithinExtent(coordinate, PROJECTION.municipalityExtent);

/** The property's land, all its pieces; null when it has none or they can't be had. */
const loadPropertyAreas = async (ol: OrigoOlNamespace, propertyId: string): Promise<MultiPolygon | null> => {
  try {
    const areas = await fetchPropertyAreas(propertyId);
    return areas.length > 0 ? new ol.geom.MultiPolygon(areas) : null;
  } catch (error) {
    console.warn('Failed to load the property areas.', error);
    return null;
  }
};

/** The land of the property with this designation; null when it can't be found or had. */
const loadAreasOf = async (ol: OrigoOlNamespace, designation: string): Promise<MultiPolygon | null> => {
  try {
    const propertyId = await findPropertyId(designation);
    return propertyId ? await loadPropertyAreas(ol, propertyId) : null;
  } catch (error) {
    console.warn('Failed to find the property.', error);
    return null;
  }
};

/** The smallest extent holding both. */
const joinExtents = ([minX, minY, maxX, maxY]: MapExtent, [x, y]: MapCoordinate): MapExtent => [
  Math.min(minX, x),
  Math.min(minY, y),
  Math.max(maxX, x),
  Math.max(maxY, y),
];

/** A point inside the largest piece: a click there picks the property. */
const pointInLargestPiece = (areas: MultiPolygon): MapCoordinate | null => {
  const largest = areas
    .getPolygons()
    .reduce<Polygon | null>((best, polygon) => (!best || polygon.getArea() > best.getArea() ? polygon : best), null);
  const [x, y] = largest?.getInteriorPoint().getCoordinates() ?? [];
  return x !== undefined && y !== undefined ? [x, y] : null;
};

/**
 * Clicks the map at `coordinate` as a user would: listeners on the map's `click` get it, that is Origo's feature
 * info and our own location picking (which only takes it with the click tool, as it does a real click). Interactions
 * such as the multiselect tools don't. Origo exposes no `MapBrowserEvent`, so this is a plain event object with the
 * members those listeners read.
 */
const clickAt = (map: OlMap, coordinate: MapCoordinate) => {
  const event = { type: 'click', coordinate, pixel: map.getPixelFromCoordinate(coordinate), dragging: false };
  map.dispatchEvent(event as unknown as BaseEvent);
};

/**
 * Takes a map out of the page. Origo adds window resize listeners that read the map's size and never removes them;
 * without a target OpenLayers makes that size undefined and they throw. [0, 0] leaves them nothing to do instead.
 */
const detachMap = (map: OlMap) => {
  map.setTarget(undefined);
  map.setSize([0, 0]);
};

/**
 * One Origo map for the lifetime of the calling component. `OrigoMap` renders the element the map is built in, with
 * `targetId` and `targetRef`; it must be rendered alongside this hook.
 */
export const useOrigoMap = ({
  onLocationChange,
  onSelectionChange,
  highlightedId = null,
  onHoverChange,
  viewOnly = false,
  shownPlace,
}: UseOrigoMapOptions) => {
  // Origo takes its target as a selector; one id per map, so two maps (or an old and a new one) never share it.
  const targetId = `${ORIGO_TARGET_ID}-${useId().replace(/[^\w-]/g, '')}`;
  const targetRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<MapRuntime | null>(null);
  // The latest callbacks, so map listeners registered once always call the current ones.
  const callbacksRef = useRef({ onLocationChange, onSelectionChange, onHoverChange });

  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [hasUserPosition, setHasUserPosition] = useState(false);
  const [outsideMunicipality, setOutsideMunicipality] = useState(false);
  const [propertyLookup, setPropertyLookup] = useState<PropertyLookup>('none');

  useEffect(() => {
    callbacksRef.current = { onLocationChange, onSelectionChange, onHoverChange };
  }, [onLocationChange, onSelectionChange, onHoverChange]);

  /** Places the location marker if inside the municipality. Returns the location placed, or null. */
  const selectLocation = useCallback((xy: MapCoordinate): MapLocation | null => {
    const runtime = runtimeRef.current;
    if (!runtime) return null;

    if (!isWithinMunicipality(runtime, xy)) {
      setOutsideMunicipality(true);
      return null;
    }
    setOutsideMunicipality(false);

    runtime.showLocationMarker(new runtime.ol.geom.Point(xy));
    const [lon, lat] = runtime.ol.proj.toLonLat(xy, PROJECTION.code) as MapCoordinate;
    const location = { xy, lat, lon };
    callbacksRef.current.onLocationChange?.(location);
    return location;
  }, []);

  /**
   * Shows a search hit. A property or an address is gone to and then clicked, as a user would: the marker goes there,
   * and Origo's feature info selects the property, which reaches the table and is fitted to like any clicked one. A
   * place name is only zoomed to, as it names an area, not a spot.
   */
  const goToSearchHit = useCallback(async (hit: SearchHit) => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const view = runtime.map.getView();
    if (hit.kind === 'place') {
      view.animate({ center: hit.coordinate, zoom: PROJECTION.placeZoom });
      return;
    }

    // An address is picked at its own point. A property's reported point need not lie on it, so it is picked inside.
    const areas =
      hit.kind === 'property' && hit.propertyId ? await loadPropertyAreas(runtime.ol, hit.propertyId) : null;
    if (runtimeRef.current !== runtime) return; // the map went while the property loaded
    const point = (areas ? pointInLargestPiece(areas) : null) ?? hit.coordinate;

    view.animate({ center: point, zoom: PROJECTION.userZoom, duration: SEARCH_GO_TO_DURATION_MS }, (completed) => {
      if (completed) clickAt(runtime.map, point);
    });
  }, []);

  const goToUserPosition = useCallback(() => {
    const runtime = runtimeRef.current;
    const position = runtime?.userPosition;
    if (!runtime || !position || !selectLocation(position)) return;
    runtime.map.getView().animate({ center: position, zoom: PROJECTION.userZoom });
  }, [selectLocation]);

  // Builds the map on mount and takes it down on unmount, so the owner can be remounted
  // (re-keyed, Fast Refresh) without old maps lingering on removed elements.
  useEffect(() => {
    // Rendered by `OrigoMap`, a child, so it is in the document by the time this runs.
    const element = targetRef.current;
    if (!element) return undefined;
    let disposed = false;
    let builtMap: OlMap | null = null;
    let stopLocating: (() => void) | undefined;
    // Replaced once the map has loaded; a pointer leaving before then has nothing to report.
    let reportHover: (id: string | null) => void = () => undefined;
    const onLeave = () => {
      reportHover(null);
    };

    const init = async () => {
      const Origo = await loadOrigo();
      if (disposed) return;

      // A copy for every map: Origo changes the options it is given (it turns the layer list around, among other
      // things), so a map built from the shared config would get what the one before left.
      const config = { ...structuredClone(ORIGO_CONFIG), target: `#${targetId}` };
      // Nothing to select in a map to look at: a click on a layer then asks nothing and draws no selection.
      if (viewOnly) config.layers = config.layers.map((layer) => ({ ...layer, queryable: false }));
      // No sprites of Origo's own: `loadOrigo` has put ours in the document, once for all maps.
      const origo = Origo(config, { svgSprites: [] });

      origo.on('load', (viewer) => {
        const map = viewer.getMap();
        if (disposed) {
          detachMap(map);
          return;
        }
        const { ol } = Origo;
        builtMap = map;

        removeDefaultControls(map, element);
        if (!viewOnly) addMultiselect(viewer);

        let hoveredId: string | null = null;
        reportHover = (id: string | null) => {
          if (id === hoveredId) return;
          hoveredId = id;
          callbacksRef.current.onHoverChange?.(id);
        };
        const selection = watchSelection(viewer, (features) => {
          hoveredId = null; // a new selection starts without a hover; the next move reports again
          callbacksRef.current.onSelectionChange?.(features);
        });
        viewer.getFeatureinfo().on('changeselection', (item) => {
          const geometry = item.getFeature().getGeometry();
          if (!geometry) return;
          map.getView().fit(geometry.getExtent(), {
            padding: PROPERTY_FIT_PADDING,
            maxZoom: PROJECTION.propertyMaxZoom,
            duration: SELECTION_FIT_DURATION_MS,
          });
        });
        map.on('pointermove', (e) => {
          if (!e.dragging) reportHover(selection.idAt(e.coordinate));
        });
        element.addEventListener('mouseleave', onLeave);

        const placeOutline = createOverlayLayer(ol, highlightStyle(ol), OVERLAY_Z_INDEX.placeOutline);
        const highlight = createOverlayLayer(ol, highlightStyle(ol), OVERLAY_Z_INDEX.highlight);
        const userDot = createOverlayLayer(ol, userPositionStyle(ol), OVERLAY_Z_INDEX.userPosition);
        const marker = createOverlayLayer(ol, locationMarkerStyle(ol), OVERLAY_Z_INDEX.locationMarker);
        [placeOutline, highlight, userDot, marker].forEach(({ layer }) => {
          map.addLayer(layer);
        });

        const runtime: MapRuntime = {
          ol,
          map,
          municipality: null,
          userPosition: null,
          showLocationMarker: marker.show,
          showHighlight: highlight.show,
          showPlaceOutline: placeOutline.show,
          geometryOf: selection.geometryOf,
          idAt: selection.idAt,
        };
        runtimeRef.current = runtime;
        setMapReady(true);

        // A map to look at stays on what it shows.
        if (!viewOnly) {
          stopLocating = locateUserOnce(ol, map, (coordinate) => {
            if (!isWithinMunicipality(runtime, coordinate)) return;
            runtime.userPosition = coordinate;
            setHasUserPosition(true);
            userDot.show(new ol.geom.Point(coordinate));
            map.getView().animate({ center: coordinate, zoom: PROJECTION.userZoom });
          });
        }

        addMunicipalityBoundary(ol, map)
          .then((municipality) => {
            runtime.municipality = municipality;
          })
          .catch((error: unknown) => {
            // Non-critical: validation falls back to the bounding box
            console.warn('Failed to load municipality boundary.', error);
          });

        // Doesn't stop the click: Origo's feature info and the multiselect plugin still get it. Clicks that draw an
        // area (box, circle, polygon) leave the picked location where it is.
        map.on('click', ({ coordinate: [x, y] }) => {
          if (viewOnly || x === undefined || y === undefined || !isClickSelecting(element)) return;
          selectLocation([x, y]);
        });
      });
    };

    init()
      .catch((error: unknown) => {
        console.error('Failed to load Origo map.', error);
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      stopLocating?.();
      element.removeEventListener('mouseleave', onLeave);
      if (builtMap) detachMap(builtMap);
      element.replaceChildren();
      runtimeRef.current = null;
      setMapReady(false);
    };
  }, [targetId, selectLocation, viewOnly]);

  // Marks the shown place and fits the view to it, once the map is there and whenever the place changes.
  const placeDesignation = shownPlace?.propertyDesignation;
  const placeLat = shownPlace?.lat;
  const placeLon = shownPlace?.lon;
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!mapReady || !runtime) return undefined;
    let replaced = false;
    const { ol, map } = runtime;
    const point =
      placeLat !== undefined && placeLon !== undefined ?
        (ol.proj.fromLonLat([placeLon, placeLat], PROJECTION.code) as MapCoordinate)
      : null;
    runtime.showLocationMarker(point ? new ol.geom.Point(point) : undefined);
    if (point) {
      map.getView().setCenter(point);
      map.getView().setZoom(PROJECTION.userZoom);
    }

    // The property is looked up after: a point is shown at once, and fitted to the property with it once found.
    const outline = async () => {
      if (!placeDesignation) {
        runtime.showPlaceOutline(undefined);
        setPropertyLookup('none');
        return;
      }
      setPropertyLookup('loading');
      const areas = await loadAreasOf(ol, placeDesignation);
      if (replaced) return;
      runtime.showPlaceOutline(areas ?? undefined);
      setPropertyLookup(areas ? 'found' : 'missing');
      if (!areas) return;
      const [minX = 0, minY = 0, maxX = 0, maxY = 0] = areas.getExtent();
      const extent: MapExtent = [minX, minY, maxX, maxY];
      map.getView().fit(point ? joinExtents(extent, point) : extent, {
        padding: PROPERTY_FIT_PADDING,
        maxZoom: PROJECTION.propertyMaxZoom,
      });
    };
    void outline();
    return () => {
      replaced = true;
    };
  }, [mapReady, placeDesignation, placeLat, placeLon]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!mapReady || !runtime) return;
    // A copy: the selected feature keeps its own geometry.
    runtime.showHighlight(highlightedId ? runtime.geometryOf(highlightedId)?.clone() : undefined);
  }, [mapReady, highlightedId]);

  /** The selected feature at a map coordinate, by id (as in `onSelectionChange`), or null. */
  const selectedIdAt = useCallback((coordinate: MapCoordinate) => runtimeRef.current?.idAt(coordinate) ?? null, []);

  return {
    targetId,
    targetRef,
    loading,
    hasUserPosition,
    outsideMunicipality,
    propertyLookup,
    goToUserPosition,
    goToSearchHit,
    selectedIdAt,
  };
};

export type OrigoMapHandle = ReturnType<typeof useOrigoMap>;
