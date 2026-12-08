"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { MapEvent } from "mapbox-gl"
import Map, { Marker } from "react-map-gl/mapbox"
import "mapbox-gl/dist/mapbox-gl.css"

const INVESTOR_CITIES = [
  { id: "manila", name: "Manila", longitude: 120.9842, latitude: 14.5995 },
  { id: "jakarta", name: "Jakarta", longitude: 106.8456, latitude: -6.2088 },
  { id: "bangkok", name: "Bangkok", longitude: 100.5018, latitude: 13.7563 },
  { id: "seoul", name: "Seoul", longitude: 126.978, latitude: 37.5665 },
  { id: "tokyo", name: "Tokyo", longitude: 139.6917, latitude: 35.6895 },
  { id: "taipei", name: "Taipei", longitude: 121.5654, latitude: 25.033 },
  { id: "dubai", name: "Dubai", longitude: 55.2708, latitude: 25.2048 },
  { id: "riyadh", name: "Riyadh", longitude: 46.6753, latitude: 24.7136 },
  { id: "doha", name: "Doha", longitude: 51.531, latitude: 25.2854 },
  { id: "london", name: "London", longitude: -0.1276, latitude: 51.5072 },
  { id: "berlin", name: "Berlin", longitude: 13.405, latitude: 52.52 },
  { id: "lisbon", name: "Lisbon", longitude: -9.1393, latitude: 38.7223 },
  { id: "toronto", name: "Toronto", longitude: -79.3832, latitude: 43.6532 },
  { id: "sao-paulo", name: "São Paulo", longitude: -46.6333, latitude: -23.5505 },
  { id: "nyc", name: "New York", longitude: -74.006, latitude: 40.7128 },
  { id: "lagos", name: "Lagos", longitude: 3.3792, latitude: 6.5244 },
  { id: "nairobi", name: "Nairobi", longitude: 36.8219, latitude: -1.2921 },
  { id: "sydney", name: "Sydney", longitude: 151.2093, latitude: -33.8688 },
] as const

/** Locked world framing — zoom stays fixed. */
const WORLD_ZOOM = 0.85
const INITIAL_VIEW = {
  longitude: 0,
  latitude: 12,
  zoom: WORLD_ZOOM,
} as const

function InvestorMap({
  token,
  onError,
}: {
  token: string
  onError: (message: string) => void
}) {
  const onMapLoad = useCallback((event: MapEvent) => {
    const map = event.target
    map.resize()
    map.touchZoomRotate.disableTapDragZoom()
    map.setConfigProperty("basemap", "theme", "monochrome")
  }, [])

  return (
    <Map
      mapboxAccessToken={token}
      initialViewState={INITIAL_VIEW}
      mapStyle="mapbox://styles/mapbox/standard"
      projection="globe"
      minZoom={WORLD_ZOOM}
      maxZoom={WORLD_ZOOM}
      renderWorldCopies={false}
      fog={{
        color: "#d8d8d8",
        "high-color": "#b8b8b8",
        "horizon-blend": 0.1,
        "space-color": "#1a1a1a",
        "star-intensity": 0.25,
      }}
      attributionControl={false}
      cooperativeGestures
      dragPan
      dragRotate
      scrollZoom={false}
      boxZoom={false}
      doubleClickZoom={false}
      touchZoomRotate
      touchPitch={false}
      keyboard={false}
      pitchWithRotate={false}
      reuseMaps
      style={{ width: "100%", height: "100%" }}
      aria-label="Investor regions across the globe"
      onLoad={onMapLoad}
      onError={(event) => {
        onError(event.error?.message || "Mapbox failed to load the basemap.")
      }}
    >
      {INVESTOR_CITIES.map((city) => (
        <Marker
          key={city.id}
          longitude={city.longitude}
          latitude={city.latitude}
          anchor="center"
          style={{ pointerEvents: "none" }}
        >
          <span
            aria-hidden
            className="relative flex size-4 items-center justify-center"
            title={city.name}
          >
            <span className="absolute size-3 animate-pulse rounded-full bg-neutral-950/30" />
            <span className="relative size-2 rounded-full bg-neutral-950 ring-2 ring-white" />
          </span>
          <span className="sr-only">{city.name} investor region</span>
        </Marker>
      ))}
    </Map>
  )
}

export function LandingGlobalMap() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN
  const shellRef = useRef<HTMLDivElement>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const [shouldMount, setShouldMount] = useState(false)

  useEffect(() => {
    const node = shellRef.current
    if (!node || !token) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShouldMount(true)
          observer.disconnect()
        }
      },
      { rootMargin: "200px 0px", threshold: 0.01 },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [token])

  if (!token) {
    return (
      <div
        role="status"
        className="flex h-[18rem] w-full items-center justify-center rounded-2xl bg-[#fafaf7]/70 px-6 text-center ring-1 ring-neutral-950/8 sm:h-[22rem]"
      >
        <p className="max-w-sm text-sm leading-6 text-neutral-600">
          Add{" "}
          <code className="rounded bg-neutral-950/5 px-1.5 py-0.5 text-[12px] text-neutral-900">
            NEXT_PUBLIC_MAPBOX_TOKEN
          </code>{" "}
          to <span className="font-medium text-neutral-800">.env.local</span> to
          show the live investor map.
        </p>
      </div>
    )
  }

  return (
    <div
      ref={shellRef}
      className="relative h-[16rem] w-full overflow-hidden rounded-2xl bg-[#cfcfcf] ring-1 ring-neutral-950/10 sm:h-[22rem]"
    >
      {mapError ? (
        <div
          role="alert"
          className="absolute inset-0 z-10 flex items-center justify-center bg-[#fafaf7]/90 px-6 text-center"
        >
          <p className="max-w-sm text-sm leading-6 text-neutral-700">{mapError}</p>
        </div>
      ) : null}
      {shouldMount ? (
        <InvestorMap token={token} onError={setMapError} />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[#cfcfcf]" />
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#ebe6dc]/55 to-transparent" />
    </div>
  )
}
