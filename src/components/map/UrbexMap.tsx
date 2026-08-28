import { ClientOnly } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

import type { MapMarker } from "./MapView";

const MapView = lazy(() => import("./MapView"));

export type { MapMarker };

function MapSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-muted/40">
      <span className="stencil text-xs text-muted-foreground">Ładowanie mapy…</span>
    </div>
  );
}

export function UrbexMap(props: React.ComponentProps<typeof MapView>) {
  return (
    <ClientOnly fallback={<MapSkeleton />}>
      <Suspense fallback={<MapSkeleton />}>
        <MapView {...props} />
      </Suspense>
    </ClientOnly>
  );
}
