'use client';

import type BaseEvent from 'ol/events/Event';
import type { Extent } from 'ol/extent';
import type Geometry from 'ol/geom/Geometry';
import type MultiPolygon from 'ol/geom/MultiPolygon';
import type Polygon from 'ol/geom/Polygon';
import type OlMap from 'ol/Map';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { type SelectedFeature, watchSelection } from './map-selection';
import { addMunicipalityBoundary, isWithinExtent } from './municipality-boundary';
import type { MapCoordinate, MapLocation, OrigoOlNamespace } from './origo.types';
import { ORIGO_CONFIG, ORIGO_TARGET_ID, PROJECTION } from './origo-config';
import { loadOrigo } from './origo-loader';
import {
  createOverlayLayer,
  highlightStyle,
  locationMarkerStyle,
  OVERLAY_Z_INDEX,
  userPositionStyle,
} from './overlay-layers';
import { fetchPropertyAreas, type SearchHit } from './place-search';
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
}

/** A built map and what the hook needs from it after it has loaded. */
interface MapRuntime {
  ol: OrigoOlNamespace;
  map: OlMap;
  /** Null until the outline has loaded; checks fall back to the bounding box until then. */
  municipality: MultiPolygon | null;
  userPosition: MapCoordinate | null;
  showLocationMarker: (geometry: Geometry | undefined) => void;
  showHighlight: (geometry: Geometry | undefined) => void;
  geometryOf: (id: string) => Geometry | undefined;
  idAt: (coordinate: MapCoordinate) => string | null;
}

/** Space around a property the view is fitted to, in pixels (top, right, bottom, left): clear of the map's buttons. */
const PROPERTY_FIT_PADDING = [80, 64, 48, 64];

/** How long going to a search hit takes; OpenLayers' default for an animation. */
const SEARCH_GO_TO_DURATION_MS = 1000;
const CLICK_GO_TO_DURATION_MS = 300;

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

/** Waits until `element` is in the document (Origo finds its target by selector), or until cancelled. */
const whenConnected = (element: HTMLElement, cancelled: () => boolean) =>
  new Promise<void>((resolve) => {
    const check = () => {
      if (element.isConnected || cancelled()) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });

/**
 * One Origo map for the lifetime of the calling component. The map lives in `element`, which this hook owns and
 * creates once, so a re-render never rebuilds it; `OrigoMap` puts the element where it is rendered.
 */
export const useOrigoMap = ({
  onLocationChange,
  onSelectionChange,
  highlightedId = null,
  onHoverChange,
}: UseOrigoMapOptions) => {
  // Origo takes its target as a selector; one id per map, so two maps (or an old and a new one) never share it.
  const targetId = `${ORIGO_TARGET_ID}-${useId().replace(/[^\w-]/g, '')}`;
  // Created on the client only (no document while server rendering); never re-created.
  const [element] = useState<HTMLDivElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const div = document.createElement('div');
    div.id = targetId;
    div.className = 'origo-map h-full w-full';
    return div;
  });
  const runtimeRef = useRef<MapRuntime | null>(null);
  /**
   * Where a search pick clicked after fitting the map to its property, until the next selection. A selection there
   * is that property, already in view. Matched by point, so a pick that selects nothing can't stop the fit of a later
   * click on another property.
   */
  const fittedPickRef = useRef<MapCoordinate | null>(null);
  // The latest callbacks, so map listeners registered once always call the current ones.
  const callbacksRef = useRef({ onLocationChange, onSelectionChange, onHoverChange });

  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [hasUserPosition, setHasUserPosition] = useState(false);
  const [outsideMunicipality, setOutsideMunicipality] = useState(false);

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

  const fit = (
    extent: Extent,
    {
      duration,
      callback,
    }: {
      duration: number;
      callback?: (completed: boolean) => void;
    }
  ) => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const view = runtime.map.getView();
    view.fit(extent, {
      padding: PROPERTY_FIT_PADDING,
      maxZoom: PROJECTION.propertyMaxZoom,
      duration,
      callback,
    });
  };

  /**
   * Shows a search hit. For a property, or an address (on the property it lies on), the view fits the property; the
   * hit is then picked as if clicked: the marker goes there, and Origo's feature info selects the property, so it
   * reaches the table the same way a click does. A place name is only zoomed to, as it names an area, not a spot.
   */
  const goToSearchHit = useCallback(async (hit: SearchHit) => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const view = runtime.map.getView();
    if (hit.kind === 'place') {
      view.animate({ center: hit.coordinate, zoom: PROJECTION.placeZoom });
      return;
    }

    const areas = hit.propertyId ? await loadPropertyAreas(runtime.ol, hit.propertyId) : null;
    if (runtimeRef.current !== runtime) return; // the map went while the property loaded

    // An address is picked at its own point. A property's reported point need not lie on it, so it is picked inside.
    const point = (hit.kind === 'property' && areas ? pointInLargestPiece(areas) : null) ?? hit.coordinate;
    const pick = (completed: boolean) => {
      if (completed) clickAt(runtime.map, point);
    };
    if (areas) {
      fit(areas.getExtent(), {
        duration: SEARCH_GO_TO_DURATION_MS,
        callback: (completed) => {
          // The map now shows the property; the click below selects it, and that selection need not fit it again.
          if (completed) fittedPickRef.current = point;
          pick(completed);
        },
      });
    } else {
      view.animate({ center: point, zoom: PROJECTION.userZoom, duration: SEARCH_GO_TO_DURATION_MS }, pick);
    }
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
      await whenConnected(element, () => disposed);
      if (disposed) return;

      // A copy for every map: Origo changes the options it is given (it turns the layer list around, among other
      // things), so a map built from the shared config would get what the one before left.
      const config = { ...structuredClone(ORIGO_CONFIG), target: `#${targetId}` };
      // No sprites of Origo's own: `loadOrigo` has put ours in the document, once for all maps.
      const origo = Origo(config, { svgSprites: [] });

      origo.on('load', (viewer) => {
        const map = viewer.getMap();
        if (disposed) {
          map.setTarget(undefined);
          return;
        }
        const { ol } = Origo;
        builtMap = map;

        removeDefaultControls(map, element);
        addMultiselect(viewer);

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
          const fittedPick = fittedPickRef.current;
          fittedPickRef.current = null;
          if (!geometry) return;
          // Selected by a search pick's click: the search has fitted the map to this property already.
          if (fittedPick && geometry.intersectsCoordinate(fittedPick)) return;
          fit(geometry.getExtent(), {
            duration: CLICK_GO_TO_DURATION_MS,
          });
        });
        map.on('pointermove', (e) => {
          if (!e.dragging) reportHover(selection.idAt(e.coordinate));
        });
        element.addEventListener('mouseleave', onLeave);

        const highlight = createOverlayLayer(ol, highlightStyle(ol), OVERLAY_Z_INDEX.highlight);
        const userDot = createOverlayLayer(ol, userPositionStyle(ol), OVERLAY_Z_INDEX.userPosition);
        const marker = createOverlayLayer(ol, locationMarkerStyle(ol), OVERLAY_Z_INDEX.locationMarker);
        [highlight, userDot, marker].forEach(({ layer }) => {
          map.addLayer(layer);
        });

        const runtime: MapRuntime = {
          ol,
          map,
          municipality: null,
          userPosition: null,
          showLocationMarker: marker.show,
          showHighlight: highlight.show,
          geometryOf: selection.geometryOf,
          idAt: selection.idAt,
        };
        runtimeRef.current = runtime;
        setMapReady(true);

        stopLocating = locateUserOnce(ol, map, (coordinate) => {
          if (!isWithinMunicipality(runtime, coordinate)) return;
          runtime.userPosition = coordinate;
          setHasUserPosition(true);
          userDot.show(new ol.geom.Point(coordinate));
          map.getView().animate({ center: coordinate, zoom: PROJECTION.userZoom });
        });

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
          if (x === undefined || y === undefined || !isClickSelecting(element)) return;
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
      builtMap?.setTarget(undefined);
      element.replaceChildren();
      element.remove();
      runtimeRef.current = null;
      setMapReady(false);
    };
  }, [element, targetId, selectLocation]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!mapReady || !runtime) return;
    // A copy: the selected feature keeps its own geometry.
    runtime.showHighlight(highlightedId ? runtime.geometryOf(highlightedId)?.clone() : undefined);
  }, [mapReady, highlightedId]);

  /** The selected feature at a map coordinate, by id (as in `onSelectionChange`), or null. */
  const selectedIdAt = useCallback((coordinate: MapCoordinate) => runtimeRef.current?.idAt(coordinate) ?? null, []);

  return { element, loading, hasUserPosition, outsideMunicipality, goToUserPosition, goToSearchHit, selectedIdAt };
};

export type OrigoMapHandle = ReturnType<typeof useOrigoMap>;
