export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const HOUR2RAD = Math.PI / 12;
export const RAD2HOUR = 12 / Math.PI;

export function deg2rad(deg) {
  return deg * DEG2RAD;
}

export function rad2deg(rad) {
  return rad * RAD2DEG;
}

export function hour2rad(hour) {
  return hour * HOUR2RAD;
}

export function rad2hour(rad) {
  return rad * RAD2HOUR;
}

export function raDecToCartesian(ra, dec, radius = 1) {
  const raRad = hour2rad(ra);
  const decRad = deg2rad(dec);
  
  const x = radius * Math.cos(decRad) * Math.cos(raRad);
  const y = radius * Math.sin(decRad);
  const z = radius * Math.cos(decRad) * Math.sin(raRad);
  
  return [x, y, z];
}

export function cartesianToRaDec(x, y, z) {
  const radius = Math.sqrt(x * x + y * y + z * z);
  const dec = Math.asin(y / radius) * RAD2DEG;
  let ra = Math.atan2(z, x) * RAD2HOUR;
  if (ra < 0) ra += 24;
  return { ra, dec, radius };
}

export function getJulianDate(date) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate() + date.getUTCHours() / 24 + 
            date.getUTCMinutes() / 1440 + date.getUTCSeconds() / 86400;
  
  let year = y;
  let month = m;
  
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  
  return Math.floor(365.25 * (year + 4716)) + 
         Math.floor(30.6001 * (month + 1)) + 
         d + B - 1524.5;
}

export function getJ2000Offset(jd) {
  return (jd - 2451545.0) / 365.25;
}

export function getSiderealTime(date, longitude = 0) {
  const jd = getJulianDate(date);
  const T = (jd - 2451545.0) / 36525.0;
  
  let st = 280.46061837 + 
          360.98564736629 * (jd - 2451545.0) + 
          0.0003032 * T * T;
  
  st = st % 360;
  if (st < 0) st += 360;
  
  st += longitude;
  st = st % 360;
  if (st < 0) st += 360;
  
  return st / 15;
}

export function applyPrecession(ra, dec, jd) {
  const T = (jd - 2451545.0) / 36525.0;
  
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T * T * T) / 3600;
  const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T * T * T) / 3600;
  const theta = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T * T * T) / 3600;
  
  const zetaRad = deg2rad(zeta);
  const zRad = deg2rad(z);
  const thetaRad = deg2rad(theta);
  
  const raRad = hour2rad(ra);
  const decRad = deg2rad(dec);
  
  const cosZeta = Math.cos(zetaRad);
  const sinZeta = Math.sin(zetaRad);
  const cosZ = Math.cos(zRad);
  const sinZ = Math.sin(zRad);
  const cosTheta = Math.cos(thetaRad);
  const sinTheta = Math.sin(thetaRad);
  
  const m00 = cosZ * cosZeta - sinZ * sinZeta * cosTheta;
  const m01 = -cosZ * sinZeta - sinZ * cosZeta * cosTheta;
  const m02 = sinZ * sinTheta;
  
  const m10 = sinZ * cosZeta + cosZ * sinZeta * cosTheta;
  const m11 = -sinZ * sinZeta + cosZ * cosZeta * cosTheta;
  const m12 = -cosZ * sinTheta;
  
  const m20 = sinZeta * sinTheta;
  const m21 = cosZeta * sinTheta;
  const m22 = cosTheta;
  
  const x = Math.cos(decRad) * Math.cos(raRad);
  const y = Math.cos(decRad) * Math.sin(raRad);
  const z_val = Math.sin(decRad);
  
  const x2 = m00 * x + m01 * y + m02 * z_val;
  const y2 = m10 * x + m11 * y + m12 * z_val;
  const z2 = m20 * x + m21 * y + m22 * z_val;
  
  const newDec = Math.asin(z2) * RAD2DEG;
  let newRa = Math.atan2(y2, x2) * RAD2HOUR;
  if (newRa < 0) newRa += 24;
  
  return { ra: newRa, dec: newDec };
}

export function createMat4() {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

export function perspective(fov, aspect, near, far) {
  const f = 1.0 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

export function lookAt(eye, center, up) {
  const [eyeX, eyeY, eyeZ] = eye;
  const [centerX, centerY, centerZ] = center;
  const [upX, upY, upZ] = up;
  
  let z0 = eyeX - centerX;
  let z1 = eyeY - centerY;
  let z2 = eyeZ - centerZ;
  
  let len = Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2);
  z0 /= len; z1 /= len; z2 /= len;
  
  let x0 = upY * z2 - upZ * z1;
  let x1 = upZ * z0 - upX * z2;
  let x2 = upX * z1 - upY * z0;
  
  len = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
  x0 /= len; x1 /= len; x2 /= len;
  
  const y0 = z1 * x2 - z2 * x1;
  const y1 = z2 * x0 - z0 * x2;
  const y2 = z0 * x1 - z1 * x0;
  
  return new Float32Array([
    x0, y0, z0, 0,
    x1, y1, z1, 0,
    x2, y2, z2, 0,
    -(x0 * eyeX + x1 * eyeY + x2 * eyeZ),
    -(y0 * eyeX + y1 * eyeY + y2 * eyeZ),
    -(z0 * eyeX + z1 * eyeY + z2 * eyeZ),
    1
  ]);
}

export function rotateX(out, rad) {
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  const a10 = out[4], a11 = out[5], a12 = out[6], a13 = out[7];
  const a20 = out[8], a21 = out[9], a22 = out[10], a23 = out[11];
  
  out[4] = a10 * c + a20 * s;
  out[5] = a11 * c + a21 * s;
  out[6] = a12 * c + a22 * s;
  out[7] = a13 * c + a23 * s;
  out[8] = a20 * c - a10 * s;
  out[9] = a21 * c - a11 * s;
  out[10] = a22 * c - a12 * s;
  out[11] = a23 * c - a13 * s;
  
  return out;
}

export function rotateY(out, rad) {
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  const a00 = out[0], a01 = out[1], a02 = out[2], a03 = out[3];
  const a20 = out[8], a21 = out[9], a22 = out[10], a23 = out[11];
  
  out[0] = a00 * c - a20 * s;
  out[1] = a01 * c - a21 * s;
  out[2] = a02 * c - a22 * s;
  out[3] = a03 * c - a23 * s;
  out[8] = a00 * s + a20 * c;
  out[9] = a01 * s + a21 * c;
  out[10] = a02 * s + a22 * c;
  out[11] = a03 * s + a23 * c;
  
  return out;
}

export function rotateZ(out, rad) {
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  const a00 = out[0], a01 = out[1], a02 = out[2], a03 = out[3];
  const a10 = out[4], a11 = out[5], a12 = out[6], a13 = out[7];
  
  out[0] = a00 * c + a10 * s;
  out[1] = a01 * c + a11 * s;
  out[2] = a02 * c + a12 * s;
  out[3] = a03 * c + a13 * s;
  out[4] = a10 * c - a00 * s;
  out[5] = a11 * c - a01 * s;
  out[6] = a12 * c - a02 * s;
  out[7] = a13 * c - a03 * s;
  
  return out;
}

export function multiplyMat4(a, b) {
  const out = new Float32Array(16);
  
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      out[i * 4 + j] = 
        a[0 * 4 + j] * b[i * 4 + 0] +
        a[1 * 4 + j] * b[i * 4 + 1] +
        a[2 * 4 + j] * b[i * 4 + 2] +
        a[3 * 4 + j] * b[i * 4 + 3];
    }
  }
  
  return out;
}

export function createOrbitViewMatrix(raRad, decRad, distance = 0) {
  const cosRa = Math.cos(raRad);
  const sinRa = Math.sin(raRad);
  const cosDec = Math.cos(decRad);
  const sinDec = Math.sin(decRad);
  
  const forward = [
    -cosDec * cosRa,
    -sinDec,
    -cosDec * sinRa
  ];
  
  const upWorld = [0, 1, 0];
  
  const right = [
    upWorld[1] * forward[2] - upWorld[2] * forward[1],
    upWorld[2] * forward[0] - upWorld[0] * forward[2],
    upWorld[0] * forward[1] - upWorld[1] * forward[0]
  ];
  const rightLen = Math.sqrt(right[0] * right[0] + right[1] * right[1] + right[2] * right[2]);
  right[0] /= rightLen; right[1] /= rightLen; right[2] /= rightLen;
  
  const up = [
    forward[1] * right[2] - forward[2] * right[1],
    forward[2] * right[0] - forward[0] * right[2],
    forward[0] * right[1] - forward[1] * right[0]
  ];
  
  const eye = [
    -forward[0] * distance,
    -forward[1] * distance,
    -forward[2] * distance
  ];
  
  const out = new Float32Array(16);
  
  out[0] = right[0];
  out[1] = right[1];
  out[2] = right[2];
  out[3] = 0;
  
  out[4] = up[0];
  out[5] = up[1];
  out[6] = up[2];
  out[7] = 0;
  
  out[8] = forward[0];
  out[9] = forward[1];
  out[10] = forward[2];
  out[11] = 0;
  
  out[12] = -(right[0] * eye[0] + right[1] * eye[1] + right[2] * eye[2]);
  out[13] = -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]);
  out[14] = -(forward[0] * eye[0] + forward[1] * eye[1] + forward[2] * eye[2]);
  out[15] = 1;
  
  return out;
}

export function computeStarPositions(stars, date) {
  const jd = getJulianDate(date);
  const positions = new Float32Array(stars.length * 3);
  const colors = new Float32Array(stars.length * 3);
  const mags = new Float32Array(stars.length);
  
  for (let i = 0; i < stars.length; i++) {
    const star = stars[i];
    const { ra, dec } = applyPrecession(star.ra, star.dec, jd);
    const [x, y, z] = raDecToCartesian(ra, dec, 1.0);
    
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    
    colors[i * 3] = star.color[0];
    colors[i * 3 + 1] = star.color[1];
    colors[i * 3 + 2] = star.color[2];
    
    mags[i] = star.mag;
  }
  
  return { positions, colors, mags };
}

export function computeLinePositions(points, date) {
  const jd = getJulianDate(date);
  const positions = [];
  
  points.forEach(point => {
    const { ra, dec } = applyPrecession(point[0], point[1], jd);
    const [x, y, z] = raDecToCartesian(ra, dec, 0.999);
    positions.push(x, y, z);
  });
  
  return new Float32Array(positions);
}
