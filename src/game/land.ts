import { geoPath, geoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/land-110m.json';

/** Escala por tramos: agranda Europa y encoge los océanos para que quepan los nodos */
const LON: [number, number][] = [[-170, 0], [-125, 72], [-66, 300], [-35, 402], [-12, 456], [32, 758], [60, 862], [80, 930], [104, 988], [145, 1146], [190, 1250]];
const LAT: [number, number][] = [[-90, 760], [-56, 640], [-35, 580], [0, 446], [35, 296], [62, 78], [84, 0], [90, -20]];

function scale(knots: [number, number][], v: number): number {
  let i = 1;
  while (i < knots.length - 1 && v > knots[i][0]) i++;
  const [[a, x], [b, y]] = [knots[i - 1], knots[i]];
  return x + ((v - a) / (b - a)) * (y - x);
}

const DEG = 180 / Math.PI;

/** Contorno de los continentes en coordenadas del mapa (solo decorativo) */
export function getLandPath(): string {
  // El mapa se corta en 170° O; geoProjection invierte la Y, por eso se devuelve negada.
  const raw = (l: number, p: number): [number, number] => [scale(LON, l * DEG + 10), -scale(LAT, p * DEG)];
  const projection = geoProjection(raw).rotate([-10, 0]).scale(1).translate([0, 0]);
  const [x0, y0] = raw(0, 0);
  projection.translate([x0, -y0]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const topo = worldAtlas as any;
  const land = feature(topo, topo.objects.land) as unknown as FeatureCollection<Geometry> | Feature<Geometry>;
  return geoPath(projection)(land) ?? '';
}
