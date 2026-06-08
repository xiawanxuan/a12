import { WebGLRenderer } from './renderer.js';
import { 
  getAllStars, 
  getStarMap, 
  getConstellationLineIndices, 
  generateGridLines,
  CONSTELLATIONS 
} from './starData.js';
import { 
  computeStarPositions, 
  computeLinePositions,
  perspective,
  createOrbitViewMatrix,
  getSiderealTime,
  hour2rad,
  rad2hour,
  rad2deg,
  DEG2RAD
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
    
    this.options = {
      showStars: true,
      showConstellationLines: true,
      showGrid: false,
      showBoundary: false
    };
    
    this.stats = {
      starCount: 0,
      fps: 0,
      lastFpsTime: 0,
      frameCount: 0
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
    
    this._buildConstellationLineData();
    this._buildGridLineData();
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
    this._updateTimeDisplay();
    this._updateDateTimeInput();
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
