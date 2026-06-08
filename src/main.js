import { WebGLRenderer } from './renderer.js';
import { 
  getAllStars, 
  getStarMap, 
  getConstellationLineIndices, 
  generateGridLines,
  CONSTELLATIONS 
} from './starData.js';
import {
  getPlanets,
  getAllPlanetOrbits,
  getPlanetList
} from './planetData.js';
import { 
  computeStarPositions, 
  computeLinePositions,
  perspective,
  createOrbitViewMatrix,
  getSiderealTime,
  hour2rad,
  rad2hour,
  rad2deg,
  deg2rad,
  DEG2RAD,
  cartesianToRaDec
} from './coordinate.js';
import { OrbitControls, TimeController } from './controls.js';

class StarMapApp {
  constructor() {
    this.canvas = document.getElementById('starCanvas');
    this.renderer = null;
    this.controls = null;
    this.timeController = null;
    
    this.stars = [];
    this.starMap = null;
    this.constellationLines = [];
    this.gridLines = [];
    
    this.planets = [];
    this.planetList = [];
    this.planetOrbits = [];
    
    this.options = {
      showStars: true,
      showConstellationLines: true,
      showGrid: false,
      showBoundary: false,
      showPlanets: true,
      showOrbits: true
    };
    
    this.stats = {
      starCount: 0,
      fps: 0,
      lastFpsTime: 0,
      frameCount: 0
    };
    
    this.popup = {
      visible: false,
      target: null,
      element: null
    };
    
    this._init();
  }
  
  _init() {
    try {
      this._initRenderer();
      this._initData();
      this._initControls();
      this._initUI();
      this._setupEventListeners();
      this._updateStarPositions();
      this._updateLinePositions();
      this._updatePlanetPositions();
      this._animate();
    } catch (error) {
      console.error('Initialization error:', error);
      this._showError(error.message);
    }
  }
  
  _initRenderer() {
    this.renderer = new WebGLRenderer(this.canvas);
    
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    const projection = perspective(Math.PI / 3, aspect, 0.01, 100);
    this.renderer.setProjectionMatrix(projection);
    
    const viewMatrix = createOrbitViewMatrix(0, 0);
    this.renderer.setViewMatrix(viewMatrix);
    
    this.renderer.setPointScale(2.0);
  }
  
  _initData() {
    this.stars = getAllStars(2500);
    this.starMap = getStarMap(this.stars);
    this.stats.starCount = this.stars.length;
    
    this.constellationLines = getConstellationLineIndices(CONSTELLATIONS, this.starMap);
    
    this.gridLines = generateGridLines();
    
    this.planetList = getPlanetList();
    this.planetOrbits = getAllPlanetOrbits();
    
    this._buildConstellationLineData();
    this._buildGridLineData();
    this._buildOrbitData();
  }
  
  _buildConstellationLineData() {
    const positions = [];
    
    this.constellationLines.forEach(line => {
      const [idx1, idx2] = line;
      const star1 = this.stars[idx1];
      const star2 = this.stars[idx2];
      
      positions.push(star1.ra, star1.dec);
      positions.push(star2.ra, star2.dec);
    });
    
    this.constellationLineRaDec = positions;
  }
  
  _buildGridLineData() {
    this.gridLineSegments = [];
    
    this.gridLines.forEach(line => {
      for (let i = 0; i < line.length - 1; i++) {
        this.gridLineSegments.push(line[i], line[i + 1]);
      }
    });
  }
  
  _buildOrbitData() {
    this.planetOrbits.forEach(orbit => {
      const color = [...orbit.color, 0.3];
      this.renderer.addOrbit(orbit.points, color, 0.8);
    });
  }
  
  _initControls() {
    this.controls = new OrbitControls(this.canvas, {
      ra: hour2rad(18),
      dec: 0,
      fov: Math.PI / 3,
      onChange: () => this._onViewChange()
    });
    
    this.timeController = new TimeController({
      speed: 1,
      onChange: () => this._onTimeChange()
    });
    
    this._onViewChange();
  }
  
  _initUI() {
    this._updateTimeDisplay();
    this._updateInfoDisplay();
    this._updateStatsDisplay();
  }
  
  _setupEventListeners() {
    window.addEventListener('resize', () => this._onResize());
    
    document.querySelectorAll('.toggle').forEach(toggle => {
      toggle.addEventListener('click', (e) => {
        const option = e.target.dataset.option;
        this._toggleOption(option, e.target);
      });
    });
    
    document.getElementById('playPauseBtn').addEventListener('click', () => {
      this.timeController.toggle();
      this._updatePlayPauseButton();
    });
    
    document.getElementById('speedSlider').addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      this.timeController.setSpeed(speed);
      document.getElementById('speedValue').textContent = speed.toFixed(0) + 'x';
    });
    
    document.getElementById('dateTimeInput').addEventListener('change', (e) => {
      const date = new Date(e.target.value);
      this.timeController.setDate(date);
    });
    
    document.getElementById('resetViewBtn').addEventListener('click', () => {
      this.controls.reset();
    });
    
    document.getElementById('resetTimeBtn').addEventListener('click', () => {
      this.timeController.reset();
      this._updateDateTimeInput();
    });
    
    this.canvas.addEventListener('click', (e) => this._onCanvasClick(e));
    
    document.getElementById('popupClose').addEventListener('click', () => {
      this._hidePopup();
    });
    
    document.addEventListener('click', (e) => {
      if (this.popup.visible) {
        const popup = document.getElementById('infoPopup');
        if (!popup.contains(e.target) && e.target !== this.canvas) {
          this._hidePopup();
        }
      }
    });
  }
  
  _toggleOption(option, element) {
    this.options[option] = !this.options[option];
    
    if (this.options[option]) {
      element.classList.add('active');
    } else {
      element.classList.remove('active');
    }
  }
  
  _onViewChange() {
    const viewMatrix = createOrbitViewMatrix(
      this.controls.getRa(),
      this.controls.getDec()
    );
    this.renderer.setViewMatrix(viewMatrix);
    
    const fov = this.controls.getFov();
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    const projection = perspective(fov, aspect, 0.01, 100);
    this.renderer.setProjectionMatrix(projection);
    
    this._updateInfoDisplay();
  }
  
  _onTimeChange() {
    this._updateStarPositions();
    this._updateLinePositions();
    this._updatePlanetPositions();
    this._updateTimeDisplay();
    this._updateDateTimeInput();
  }
  
  _updatePlanetPositions() {
    const date = this.timeController.getDate();
    this.planets = getPlanets(date);
    this.renderer.setPlanetData(this.planets);
    
    if (this.popup.visible && this.popup.target && this.popup.target.type === 'planet') {
      const planet = this.planets.find(p => p.id === this.popup.target.id);
      if (planet) {
        this.popup.target = { ...this.popup.target, ...planet };
        this._updatePopupPosition();
      }
    }
  }
  
  _updateStarPositions() {
    const date = this.timeController.getDate();
    const { positions, colors, mags } = computeStarPositions(this.stars, date);
    this.renderer.setStarData(positions, colors, mags);
  }
  
  _updateLinePositions() {
    const date = this.timeController.getDate();
    
    const constellationPoints = [];
    for (let i = 0; i < this.constellationLineRaDec.length; i += 2) {
      const ra = this.constellationLineRaDec[i];
      const dec = this.constellationLineRaDec[i + 1];
      constellationPoints.push([ra, dec]);
    }
    const constellationPos = computeLinePositions(constellationPoints, date);
    
    const gridPoints = this.gridLineSegments.map(seg => [seg[0], seg[1]]);
    const gridPos = computeLinePositions(gridPoints, date);
    
    if (this.renderer.lineData.length === 0) {
      this.renderer.addLineSet(constellationPos, [0.35, 0.65, 0.85, 0.6], 1);
      this.renderer.addLineSet(gridPos, [0.3, 0.4, 0.5, 0.25], 0.5);
    } else {
      this.renderer.updateLineData(0, constellationPos);
      this.renderer.updateLineData(1, gridPos);
    }
  }
  
  _onResize() {
    this._onViewChange();
  }
  
  _updateTimeDisplay() {
    const date = this.timeController.getDate();
    
    const dateStr = date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    
    const timeStr = date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    
    document.getElementById('dateDisplay').textContent = dateStr;
    document.getElementById('timeDisplay').textContent = timeStr;
  }
  
  _updateDateTimeInput() {
    const date = this.timeController.getDate();
    const input = document.getElementById('dateTimeInput');
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    input.value = `${year}-${month}-${day}T${hours}:${minutes}`;
  }
  
  _updateInfoDisplay() {
    const ra = this.controls.getRaDegrees();
    const dec = this.controls.getDecDegrees();
    const fov = this.controls.getFovDegrees();
    
    const raStr = `${Math.floor(ra)}h ${Math.floor((ra % 1) * 60)}m`;
    const decStr = `${dec >= 0 ? '+' : ''}${dec.toFixed(2)}°`;
    const fovStr = `${fov.toFixed(1)}°`;
    
    document.getElementById('raValue').textContent = raStr;
    document.getElementById('decValue').textContent = decStr;
    document.getElementById('fovValue').textContent = fovStr;
    
    const date = this.timeController.getDate();
    const lst = getSiderealTime(date, 116.4);
    const lstStr = `${Math.floor(lst)}h ${Math.floor((lst % 1) * 60)}m`;
    document.getElementById('lstValue').textContent = lstStr;
  }
  
  _updateStatsDisplay() {
    document.getElementById('starCount').textContent = this.stats.starCount.toLocaleString();
    document.getElementById('fpsValue').textContent = Math.round(this.stats.fps) + ' fps';
  }
  
  _updatePlayPauseButton() {
    const btn = document.getElementById('playPauseBtn');
    btn.textContent = this.timeController.getIsPlaying() ? '⏸ 暂停' : '▶ 播放';
  }
  
  _showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(20, 10, 10, 0.95);
      border: 1px solid #ef5350;
      border-radius: 8px;
      padding: 30px 40px;
      color: #ef5350;
      font-family: monospace;
      z-index: 1000;
      text-align: center;
    `;
    errorDiv.innerHTML = `
      <h3 style="margin-bottom: 16px; color: #ef5350;">初始化失败</h3>
      <p>${message}</p>
    `;
    document.body.appendChild(errorDiv);
  }
  
  _onCanvasClick(e) {
    if (this.controls.isDragging) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const target = this._pickObject(x, y);
    
    if (target) {
      this._showPopup(target, e.clientX, e.clientY);
    } else {
      this._hidePopup();
    }
  }
  
  _pickObject(clickX, clickY) {
    const dpr = window.devicePixelRatio || 1;
    const canvasWidth = this.canvas.clientWidth;
    const canvasHeight = this.canvas.clientHeight;
    
    const ndcX = ((clickX / canvasWidth) * 2 - 1);
    const ndcY = (1 - (clickY / canvasHeight) * 2);
    
    const fov = this.controls.getFov();
    const aspect = canvasWidth / canvasHeight;
    const tanFov = Math.tan(fov / 2);
    
    const rayDir = [
      ndcX * tanFov * aspect,
      ndcY * tanFov,
      -1.0
    ];
    
    const rayLen = Math.sqrt(rayDir[0] * rayDir[0] + rayDir[1] * rayDir[1] + rayDir[2] * rayDir[2]);
    rayDir[0] /= rayLen;
    rayDir[1] /= rayLen;
    rayDir[2] /= rayLen;
    
    const ra = this.controls.getRa();
    const dec = this.controls.getDec();
    
    const cosRa = Math.cos(ra);
    const sinRa = Math.sin(ra);
    const cosDec = Math.cos(dec);
    const sinDec = Math.sin(dec);
    
    const forward = [-cosDec * cosRa, -sinDec, -cosDec * sinRa];
    const right = [
      0 * forward[2] - 1 * forward[1],
      1 * forward[0] - 0 * forward[2],
      0 * forward[1] - 0 * forward[0]
    ];
    const rightLen = Math.sqrt(right[0] * right[0] + right[1] * right[1] + right[2] * right[2]);
    right[0] /= rightLen; right[1] /= rightLen; right[2] /= rightLen;
    
    const up = [
      forward[1] * right[2] - forward[2] * right[1],
      forward[2] * right[0] - forward[0] * right[2],
      forward[0] * right[1] - forward[1] * right[0]
    ];
    
    const worldRayDir = [
      right[0] * rayDir[0] + up[0] * rayDir[1] + forward[0] * rayDir[2],
      right[1] * rayDir[0] + up[1] * rayDir[1] + forward[1] * rayDir[2],
      right[2] * rayDir[0] + up[2] * rayDir[1] + forward[2] * rayDir[2]
    ];
    
    let bestTarget = null;
    let bestDistance = Infinity;
    
    if (this.options.showPlanets) {
      for (const planet of this.planets) {
        const dist = this._raySphereIntersection(
          [0, 0, 0], worldRayDir,
          [planet.x, planet.y, planet.z], 0.015
        );
        if (dist !== null && dist < bestDistance) {
          bestDistance = dist;
          bestTarget = { type: 'planet', data: planet, id: planet.id };
        }
      }
    }
    
    if (this.options.showStars && !bestTarget) {
      let bestStarDist = Infinity;
      let bestStarIndex = -1;
      
      const threshold = 0.02;
      
      for (let i = 0; i < this.stars.length; i++) {
        const star = this.stars[i];
        
        const { ra, dec } = this._getStarRaDec(star);
        const cosRa2 = Math.cos(hour2rad(ra));
        const sinRa2 = Math.sin(hour2rad(ra));
        const cosDec2 = Math.cos(deg2rad(dec));
        const sinDec2 = Math.sin(deg2rad(dec));
        
        const starPos = [
          cosDec2 * cosRa2,
          sinDec2,
          cosDec2 * sinRa2
        ];
        
        const dot = starPos[0] * worldRayDir[0] + starPos[1] * worldRayDir[1] + starPos[2] * worldRayDir[2];
        const angle = Math.acos(Math.min(1, Math.max(-1, dot)));
        
        if (angle < threshold && angle < bestStarDist) {
          bestStarDist = angle;
          bestStarIndex = i;
        }
      }
      
      if (bestStarIndex >= 0) {
        bestTarget = { type: 'star', data: this.stars[bestStarIndex], index: bestStarIndex };
      }
    }
    
    return bestTarget;
  }
  
  _getStarRaDec(star) {
    const date = this.timeController.getDate();
    const jd = this._getJulianDate(date);
    return this._applyPrecession(star.ra, star.dec, jd);
  }
  
  _getJulianDate(date) {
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
  
  _applyPrecession(ra, dec, jd) {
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
    
    const newDec = Math.asin(z2) * (180 / Math.PI);
    let newRa = Math.atan2(y2, x2) * (12 / Math.PI);
    if (newRa < 0) newRa += 24;
    
    return { ra: newRa, dec: newDec };
  }
  
  _raySphereIntersection(rayOrigin, rayDir, sphereCenter, sphereRadius) {
    const oc = [
      rayOrigin[0] - sphereCenter[0],
      rayOrigin[1] - sphereCenter[1],
      rayOrigin[2] - sphereCenter[2]
    ];
    
    const a = rayDir[0] * rayDir[0] + rayDir[1] * rayDir[1] + rayDir[2] * rayDir[2];
    const b = 2 * (oc[0] * rayDir[0] + oc[1] * rayDir[1] + oc[2] * rayDir[2]);
    const c = (oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2]) - sphereRadius * sphereRadius;
    
    const discriminant = b * b - 4 * a * c;
    
    if (discriminant < 0) return null;
    
    const t = (-b - Math.sqrt(discriminant)) / (2 * a);
    return t > 0 ? t : null;
  }
  
  _showPopup(target, x, y) {
    const popup = document.getElementById('infoPopup');
    const title = document.getElementById('popupTitle');
    const body = document.getElementById('popupBody');
    
    this.popup.visible = true;
    this.popup.target = target;
    
    popup.style.display = 'block';
    popup.classList.remove('info-popup-star', 'info-popup-planet');
    
    let html = '';
    
    if (target.type === 'star') {
      const star = target.data;
      popup.classList.add('info-popup-star');
      title.textContent = star.name || '恒星 ' + star.hip;
      
      const raStr = `${Math.floor(star.ra)}h ${Math.floor((star.ra % 1) * 60)}m`;
      const decStr = `${star.dec >= 0 ? '+' : ''}${star.dec.toFixed(2)}°`;
      
      html = `
        <div class="info-popup-row">
          <span class="info-popup-label">类型</span>
          <span class="info-popup-type">恒星</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">视星等</span>
          <span class="info-popup-value">${star.mag.toFixed(2)}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">赤经 RA</span>
          <span class="info-popup-value">${raStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">赤纬 Dec</span>
          <span class="info-popup-value">${decStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">光谱型</span>
          <span class="info-popup-value">${star.spect || '未知'}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">HIP编号</span>
          <span class="info-popup-value">${star.hip}</span>
        </div>
      `;
    } else if (target.type === 'planet') {
      const planet = target.data;
      popup.classList.add('info-popup-planet');
      title.textContent = planet.name + ' (' + planet.latin + ')';
      
      const raStr = `${Math.floor(planet.ra)}h ${Math.floor((planet.ra % 1) * 60)}m`;
      const decStr = `${planet.dec >= 0 ? '+' : ''}${planet.dec.toFixed(2)}°`;
      const distStr = planet.distance.toFixed(3) + ' AU';
      const radiusStr = planet.radius.toLocaleString() + ' km';
      
      let magStr = '';
      if (planet.id === 'mercury') magStr = '-0.2 ~ 5.5';
      else if (planet.id === 'venus') magStr = '-4.9 ~ -3.8';
      else if (planet.id === 'mars') magStr = '-2.9 ~ 1.8';
      else if (planet.id === 'jupiter') magStr = '-2.9 ~ -1.6';
      else if (planet.id === 'saturn') magStr = '-0.6 ~ 0.5';
      else if (planet.id === 'uranus') magStr = '5.4 ~ 6.0';
      else if (planet.id === 'neptune') magStr = '7.7 ~ 8.0';
      
      html = `
        <div class="info-popup-row">
          <span class="info-popup-label">类型</span>
          <span class="info-popup-type">${planet.type}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">视星等</span>
          <span class="info-popup-value">${magStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">赤经 RA</span>
          <span class="info-popup-value">${raStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">赤纬 Dec</span>
          <span class="info-popup-value">${decStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">日心距离</span>
          <span class="info-popup-value">${distStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">行星半径</span>
          <span class="info-popup-value">${radiusStr}</span>
        </div>
        <div class="info-popup-row">
          <span class="info-popup-label">公转周期</span>
          <span class="info-popup-value">${planet.orbitalPeriod.toFixed(1)} 天</span>
        </div>
        ${planet.hasRings ? `
        <div class="info-popup-row">
          <span class="info-popup-label">行星环</span>
          <span class="info-popup-value">有</span>
        </div>` : ''}
      `;
    }
    
    body.innerHTML = html;
    
    const popupWidth = popup.offsetWidth;
    const popupHeight = popup.offsetHeight;
    
    let left = x + 15;
    let top = y + 15;
    
    if (left + popupWidth > window.innerWidth) {
      left = x - popupWidth - 15;
    }
    if (top + popupHeight > window.innerHeight) {
      top = y - popupHeight - 15;
    }
    if (left < 0) left = 10;
    if (top < 0) top = 10;
    
    popup.style.left = left + 'px';
    popup.style.top = top + 'px';
  }
  
  _hidePopup() {
    const popup = document.getElementById('infoPopup');
    popup.style.display = 'none';
    this.popup.visible = false;
    this.popup.target = null;
  }
  
  _updatePopupPosition() {
    if (!this.popup.visible || !this.popup.target) return;
    
    const target = this.popup.target;
    if (target.type === 'planet') {
      const planet = this.planets.find(p => p.id === target.id);
      if (planet) {
        target.data = { ...target.data, ...planet };
        
        const body = document.getElementById('popupBody');
        const raStr = `${Math.floor(planet.ra)}h ${Math.floor((planet.ra % 1) * 60)}m`;
        const decStr = `${planet.dec >= 0 ? '+' : ''}${planet.dec.toFixed(2)}°`;
        const distStr = planet.distance.toFixed(3) + ' AU';
        
        const raRow = body.querySelector('.info-popup-row:nth-child(3) .info-popup-value');
        const decRow = body.querySelector('.info-popup-row:nth-child(4) .info-popup-value');
        const distRow = body.querySelector('.info-popup-row:nth-child(5) .info-popup-value');
        
        if (raRow) raRow.textContent = raStr;
        if (decRow) decRow.textContent = decStr;
        if (distRow) distRow.textContent = distStr;
      }
    }
  }
  
  _animate(timestamp) {
    requestAnimationFrame((t) => this._animate(t));
    
    if (!timestamp) return;
    
    if (!this.stats.lastFpsTime) {
      this.stats.lastFpsTime = timestamp;
    }
    
    this.stats.frameCount++;
    if (timestamp - this.stats.lastFpsTime >= 1000) {
      this.stats.fps = this.stats.frameCount * 1000 / (timestamp - this.stats.lastFpsTime);
      this.stats.frameCount = 0;
      this.stats.lastFpsTime = timestamp;
      this._updateStatsDisplay();
    }
    
    this.renderer.render(this.options);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new StarMapApp();
});
