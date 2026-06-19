import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { FeatureCollection } from 'geojson';
import type { CDIRanking } from '../../types';

const DISTRICT_BOUNDARIES: Record<string, { coordinates: number[][]; center: [number, number] }> = {
  nanded: { coordinates: [[18.6, 77.0], [18.6, 78.2], [19.2, 78.2], [19.2, 77.0]], center: [18.90, 77.60] },
  parbhani: { coordinates: [[19.2, 76.4], [19.2, 77.3], [19.8, 77.3], [19.8, 76.4]], center: [19.50, 76.85] },
  hingoli: { coordinates: [[19.5, 76.8], [19.5, 77.4], [20.0, 77.4], [20.0, 76.8]], center: [19.75, 77.10] },
  washim: { coordinates: [[20.0, 76.8], [20.0, 77.5], [20.5, 77.5], [20.5, 76.8]], center: [20.25, 77.15] },
  buldhana: { coordinates: [[20.0, 75.8], [20.0, 76.6], [20.9, 76.6], [20.9, 75.8]], center: [20.45, 76.20] },
  yavatmal: { coordinates: [[19.8, 77.5], [19.8, 78.7], [20.6, 78.7], [20.6, 77.5]], center: [20.20, 78.10] },
  akola: { coordinates: [[20.5, 76.6], [20.5, 77.3], [21.0, 77.3], [21.0, 76.6]], center: [20.75, 76.95] },
  wardha: { coordinates: [[20.6, 78.3], [20.6, 79.0], [21.2, 79.0], [21.2, 78.3]], center: [20.90, 78.65] },
  amravati: { coordinates: [[20.9, 77.3], [20.9, 78.2], [21.6, 78.2], [21.6, 77.3]], center: [21.25, 77.75] },
  nagpur: { coordinates: [[21.0, 78.8], [21.0, 79.6], [21.6, 79.6], [21.6, 78.8]], center: [21.30, 79.20] },
};

interface MapViewProps {
  rankings: CDIRanking[] | null;
  selectedDistrict: string | null;
  onDistrictSelect: (districtId: string) => void;
}

function getColor(score: number): string {
  if (score >= 70) return '#dc2626';
  if (score >= 50) return '#ea580c';
  if (score >= 30) return '#ca8a04';
  return '#16a34a';
}

function getScore(rankings: CDIRanking[] | null, districtId: string): { score: number; level: string } {
  if (!rankings) return { score: 0, level: 'low' };
  const found = rankings.find((r) => r.district_id === districtId);
  if (!found) return { score: 0, level: 'low' };
  return { score: found.cdi_score, level: found.alert_level };
}

function buildGeoJSONFeature(id: string, name: string, coords: number[][], score: number, level: string): FeatureCollection['features'][0] {
  return {
    type: 'Feature' as const,
    properties: { id, name, cdi_score: score, alert_level: level },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [[...coords.map((c) => [c[1], c[0]])]],
    },
  };
}

const DISTRICT_NAMES: Record<string, string> = {
  yavatmal: 'Yavatmal', wardha: 'Wardha', buldhana: 'Buldhana',
  akola: 'Akola', amravati: 'Amravati', nagpur: 'Nagpur',
  washim: 'Washim', hingoli: 'Hingoli', parbhani: 'Parbhani', nanded: 'Nanded',
};

function MapContent({ rankings, selectedDistrict, onDistrictSelect }: MapViewProps) {
  const map = useMap();
  const geoJsonLayer = useRef<L.GeoJSON | null>(null);

  useEffect(() => {
    if (geoJsonLayer.current) {
      map.removeLayer(geoJsonLayer.current);
    }

    const features = Object.entries(DISTRICT_BOUNDARIES).map(([id, data]) => {
      const { score, level } = getScore(rankings, id);
      return buildGeoJSONFeature(id, DISTRICT_NAMES[id] || id, data.coordinates, score, level);
    });

    const geoJson: FeatureCollection = {
      type: 'FeatureCollection',
      features,
    };

    const labelGroup = L.layerGroup();

    const layer = L.geoJSON(geoJson, {
      style: (feature) => {
        const isSelected = feature?.properties?.id === selectedDistrict;
        return {
          fillColor: getColor(feature?.properties?.cdi_score ?? 0),
          weight: isSelected ? 3 : 1.5,
          opacity: 1,
          color: isSelected ? '#ffffff' : '#334155',
          fillOpacity: isSelected ? 0.7 : 0.5,
        };
      },
      onEachFeature: (feature, layer) => {
        const props = feature.properties;
        const center = DISTRICT_BOUNDARIES[props.id]?.center;
        layer.bindTooltip(
          `<strong>${props.name}</strong><br/>CDI: ${props.cdi_score?.toFixed(1) ?? 'N/A'}<br/>Level: ${props.alert_level}`,
          { sticky: true, className: 'district-tooltip' }
        );
        layer.on('click', () => {
          onDistrictSelect(props.id);
        });
        if (center) {
          const label = L.marker(center, {
            icon: L.divIcon({
              className: '',
              html: `<div style="
                background: rgba(0,0,0,0.65); color: white;
                font: bold 10px monospace; padding: 2px 6px;
                border-radius: 3px; white-space: nowrap;
                border: 1px solid rgba(255,255,255,0.3);
                text-shadow: 0 1px 2px rgba(0,0,0,0.5);
              ">${props.name} &nbsp;<span style="color:${
                props.cdi_score >= 70 ? '#f87171' :
                props.cdi_score >= 50 ? '#fb923c' :
                props.cdi_score >= 30 ? '#facc15' : '#4ade80'
              }">${props.cdi_score?.toFixed(1) ?? 'N/A'}</span></div>`,
              iconSize: [0, 0],
              iconAnchor: [0, 0],
            }),
            interactive: false,
          });
          labelGroup.addLayer(label);
        }
      },
    });

    layer.addTo(map);
    labelGroup.addTo(map);
    geoJsonLayer.current = layer;

    return () => {
      if (geoJsonLayer.current) {
        map.removeLayer(geoJsonLayer.current);
        geoJsonLayer.current = null;
      }
      labelGroup.clearLayers();
    };
  }, [rankings, selectedDistrict, onDistrictSelect, map]);

  return null;
}

export default function MapView(props: MapViewProps) {
  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[20.5, 78.5]}
        zoom={7}
        className="h-full w-full"
        zoomControl={false}
        style={{ background: '' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
        />
        <MapContent {...props} />
      </MapContainer>
      <div className="absolute bottom-4 right-4 z-[1000] bg-slate-900/90 border border-slate-700 rounded p-2 text-xs font-mono">
        <div className="text-slate-400 mb-1 text-[10px] tracking-wider">CDI SCORE</div>
        <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-alert-critical" /> Critical (&ge;70)</div>
        <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-alert-high" /> High (50-70)</div>
        <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-alert-medium" /> Medium (30-50)</div>
        <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-alert-low" /> Low (&lt;30)</div>
      </div>
    </div>
  );
}
