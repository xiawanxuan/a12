import { getJulianDate, raDecToCartesian, deg2rad, hour2rad } from './coordinate.js';

const PLANETS = [
  {
    id: 'mercury',
    name: '水星',
    latin: 'Mercury',
    color: [0.75, 0.7, 0.65],
    size: 0.4,
    distance: 0.39,
    orbitalPeriod: 87.97,
    inclination: 7.0,
    ascendingNode: 48.33,
    argPerihelion: 29.12,
    meanAnomaly: 174.796,
    eccentricity: 0.2056,
    radius: 2440,
    type: '类地行星'
  },
  {
    id: 'venus',
    name: '金星',
    latin: 'Venus',
    color: [1.0, 0.85, 0.6],
    size: 0.7,
    distance: 0.72,
    orbitalPeriod: 224.7,
    inclination: 3.39,
    ascendingNode: 76.68,
    argPerihelion: 54.88,
    meanAnomaly: 50.407,
    eccentricity: 0.0067,
    radius: 6052,
    type: '类地行星'
  },
  {
    id: 'mars',
    name: '火星',
    latin: 'Mars',
    color: [0.9, 0.4, 0.25],
    size: 0.55,
    distance: 1.52,
    orbitalPeriod: 686.97,
    inclination: 1.85,
    ascendingNode: 49.56,
    argPerihelion: 286.5,
    meanAnomaly: 19.412,
    eccentricity: 0.0934,
    radius: 3390,
    type: '类地行星'
  },
  {
    id: 'jupiter',
    name: '木星',
    latin: 'Jupiter',
    color: [0.95, 0.8, 0.6],
    size: 1.3,
    distance: 5.2,
    orbitalPeriod: 4332.59,
    inclination: 1.31,
    ascendingNode: 100.49,
    argPerihelion: 273.87,
    meanAnomaly: 20.02,
    eccentricity: 0.049,
    radius: 69911,
    type: '气态巨行星'
  },
  {
    id: 'saturn',
    name: '土星',
    latin: 'Saturn',
    color: [0.9, 0.85, 0.65],
    size: 1.1,
    distance: 9.58,
    orbitalPeriod: 10759.22,
    inclination: 2.49,
    ascendingNode: 113.64,
    argPerihelion: 339.39,
    meanAnomaly: 317.02,
    eccentricity: 0.0565,
    radius: 58232,
    type: '气态巨行星',
    hasRings: true
  },
  {
    id: 'uranus',
    name: '天王星',
    latin: 'Uranus',
    color: [0.7, 0.85, 0.9],
    size: 0.8,
    distance: 19.22,
    orbitalPeriod: 30688.5,
    inclination: 0.77,
    ascendingNode: 74.01,
    argPerihelion: 98.99,
    meanAnomaly: 142.24,
    eccentricity: 0.0457,
    radius: 25362,
    type: '冰巨星'
  },
  {
    id: 'neptune',
    name: '海王星',
    latin: 'Neptune',
    color: [0.5, 0.6, 0.9],
    size: 0.78,
    distance: 30.05,
    orbitalPeriod: 60182.0,
    inclination: 1.77,
    ascendingNode: 131.72,
    argPerihelion: 265.64,
    meanAnomaly: 259.88,
    eccentricity: 0.0113,
    radius: 24622,
    type: '冰巨星'
  }
];

function solveKepler(M, e, tolerance = 0.0001) {
  let E = M;
  for (let i = 0; i < 100; i++) {
    const dE = (M - E + e * Math.sin(E)) / (1 - e * Math.cos(E));
    E += dE;
    if (Math.abs(dE) < tolerance) break;
  }
  return E;
}

export function getPlanetPosition(planet, date) {
  const jd = getJulianDate(date);
  const daysSinceJ2000 = jd - 2451545.0;
  
  const n = (2 * Math.PI) / planet.orbitalPeriod;
  const M = deg2rad(planet.meanAnomaly) + n * daysSinceJ2000;
  const M_normalized = M % (2 * Math.PI);
  
  const e = planet.eccentricity;
  const E = solveKepler(M_normalized, e);
  
  const nu = 2 * Math.atan2(
    Math.sqrt(1 + e) * Math.sin(E / 2),
    Math.sqrt(1 - e) * Math.cos(E / 2)
  );
  
  const r = planet.distance * (1 - e * Math.cos(E));
  
  const omega = deg2rad(planet.argPerihelion);
  const Omega = deg2rad(planet.ascendingNode);
  const incl = deg2rad(planet.inclination);
  
  const xOrbit = r * Math.cos(nu);
  const yOrbit = r * Math.sin(nu);
  
  const x = xOrbit * (Math.cos(omega) * Math.cos(Omega) - Math.sin(omega) * Math.sin(Omega) * Math.cos(incl)) -
            yOrbit * (Math.sin(omega) * Math.cos(Omega) + Math.cos(omega) * Math.sin(Omega) * Math.cos(incl));
  const y = xOrbit * (Math.cos(omega) * Math.sin(Omega) + Math.sin(omega) * Math.cos(Omega) * Math.cos(incl)) -
            yOrbit * (Math.sin(omega) * Math.sin(Omega) - Math.cos(omega) * Math.cos(Omega) * Math.cos(incl));
  const z = xOrbit * Math.sin(omega) * Math.sin(incl) + yOrbit * Math.cos(omega) * Math.sin(incl);
  
  const eps = deg2rad(23.439281);
  const xEquat = x;
  const yEquat = y * Math.cos(eps) - z * Math.sin(eps);
  const zEquat = y * Math.sin(eps) + z * Math.cos(eps);
  
  let ra = Math.atan2(yEquat, xEquat);
  if (ra < 0) ra += 2 * Math.PI;
  const dec = Math.asin(zEquat / Math.sqrt(xEquat * xEquat + yEquat * yEquat + zEquat * zEquat));
  
  const radius = 0.9;
  const raHour = ra / (Math.PI / 12);
  const decDeg = dec * (180 / Math.PI);
  
  const [x3d, y3d, z3d] = raDecToCartesian(raHour, decDeg, radius);
  
  return {
    ra: raHour,
    dec: decDeg,
    x: x3d,
    y: y3d,
    z: z3d,
    distance: r
  };
}

export function getPlanets(date) {
  return PLANETS.map(planet => {
    const pos = getPlanetPosition(planet, date);
    return {
      ...planet,
      ...pos
    };
  });
}

export function getPlanetOrbit(planet, segments = 128) {
  const points = [];
  
  for (let i = 0; i <= segments; i++) {
    const M = (i / segments) * 2 * Math.PI;
    const e = planet.eccentricity;
    const E = solveKepler(M, e);
    
    const nu = 2 * Math.atan2(
      Math.sqrt(1 + e) * Math.sin(E / 2),
      Math.sqrt(1 - e) * Math.cos(E / 2)
    );
    
    const r = planet.distance * (1 - e * Math.cos(E));
    
    const omega = deg2rad(planet.argPerihelion);
    const Omega = deg2rad(planet.ascendingNode);
    const incl = deg2rad(planet.inclination);
    
    const xOrbit = r * Math.cos(nu);
    const yOrbit = r * Math.sin(nu);
    
    const x = xOrbit * (Math.cos(omega) * Math.cos(Omega) - Math.sin(omega) * Math.sin(Omega) * Math.cos(incl)) -
              yOrbit * (Math.sin(omega) * Math.cos(Omega) + Math.cos(omega) * Math.sin(Omega) * Math.cos(incl));
    const y = xOrbit * (Math.cos(omega) * Math.sin(Omega) + Math.sin(omega) * Math.cos(Omega) * Math.cos(incl)) -
              yOrbit * (Math.sin(omega) * Math.sin(Omega) - Math.cos(omega) * Math.cos(Omega) * Math.cos(incl));
    const z = xOrbit * Math.sin(omega) * Math.sin(incl) + yOrbit * Math.cos(omega) * Math.sin(incl);
    
    const eps = deg2rad(23.439281);
    const xEquat = x;
    const yEquat = y * Math.cos(eps) - z * Math.sin(eps);
    const zEquat = y * Math.sin(eps) + z * Math.cos(eps);
    
    let ra = Math.atan2(yEquat, xEquat);
    if (ra < 0) ra += 2 * Math.PI;
    const dec = Math.asin(zEquat / Math.sqrt(xEquat * xEquat + yEquat * yEquat + zEquat * zEquat));
    
    const raHour = ra / (Math.PI / 12);
    const decDeg = dec * (180 / Math.PI);
    
    const [x3d, y3d, z3d] = raDecToCartesian(raHour, decDeg, 0.899);
    
    points.push(x3d, y3d, z3d);
  }
  
  return new Float32Array(points);
}

export function getAllPlanetOrbits() {
  return PLANETS.map(planet => ({
    planetId: planet.id,
    planetName: planet.name,
    color: planet.color,
    points: getPlanetOrbit(planet)
  }));
}

export function getPlanetList() {
  return [...PLANETS];
}
