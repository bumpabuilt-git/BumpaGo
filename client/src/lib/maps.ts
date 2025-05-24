export interface MapLocation {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
}

export function generateStaticMapUrl(locations: MapLocation[], width = 800, height = 600): string {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "demo-key";
  const baseUrl = "https://maps.googleapis.com/maps/api/staticmap";
  
  const center = calculateCenter(locations);
  const markers = locations.map(loc => 
    `markers=color:red%7Clabel:${loc.id}%7C${loc.latitude},${loc.longitude}`
  ).join("&");
  
  return `${baseUrl}?center=${center.lat},${center.lng}&zoom=12&size=${width}x${height}&${markers}&key=${apiKey}`;
}

function calculateCenter(locations: MapLocation[]) {
  const avgLat = locations.reduce((sum, loc) => sum + loc.latitude, 0) / locations.length;
  const avgLng = locations.reduce((sum, loc) => sum + loc.longitude, 0) / locations.length;
  return { lat: avgLat, lng: avgLng };
}

export function getDirectionsUrl(destination: string): string {
  const encodedDestination = encodeURIComponent(destination);
  return `https://www.google.com/maps/dir/?api=1&destination=${encodedDestination}`;
}
