import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  status?: "approved" | "pending" | "danger";
  subtitle?: string;
};

function pinIcon(status: MapMarker["status"]) {
  return L.divIcon({
    className: "",
    html: `<div class="urbex-pin" data-status="${status ?? "approved"}"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 24],
    popupAnchor: [0, -22],
  });
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function Recenter({ center, zoom }: { center: [number, number]; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom ?? map.getZoom());
  }, [center[0], center[1], zoom]);
  return null;
}

export default function MapView({
  markers = [],
  center = [52.06, 19.48],
  zoom = 6,
  onPick,
  onMarkerClick,
  recenter,
  className = "h-full w-full",
}: {
  markers?: MapMarker[];
  center?: [number, number];
  zoom?: number;
  onPick?: (lat: number, lng: number) => void;
  onMarkerClick?: (id: string) => void;
  recenter?: [number, number] | null;
  className?: string;
}) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom className={className}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {onPick ? <ClickHandler onPick={onPick} /> : null}
      {recenter ? <Recenter center={recenter} zoom={13} /> : null}
      {markers.map((marker) => (
        <Marker
          key={marker.id}
          position={[marker.lat, marker.lng]}
          icon={pinIcon(marker.status)}
          eventHandlers={onMarkerClick ? { click: () => onMarkerClick(marker.id) } : undefined}
        >
          <Popup>
            <span className="stencil text-xs">{marker.title}</span>
            {marker.subtitle ? (
              <span className="block text-xs text-muted-foreground">{marker.subtitle}</span>
            ) : null}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
