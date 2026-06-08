import { deg2rad, rad2deg, hour2rad, rad2hour } from './coordinate.js';

export class OrbitControls {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    
    this.ra = options.ra || 0;
    this.dec = options.dec || 0;
    this.fov = options.fov || Math.PI / 3;
    
    this.minFov = options.minFov || deg2rad(10);
    this.maxFov = options.maxFov || deg2rad(120);
    
    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    
    this.rotateSpeed = options.rotateSpeed || 0.005;
    this.zoomSpeed = options.zoomSpeed || 0.001;
    
    this.onChange = options.onChange || (() => {});
    
    this.isPinching = false;
    this.lastPinchDistance = 0;
    this.touchStartX = 0;
    this.touchStartY = 0;
    
    this._bindEvents();
  }
  
  _bindEvents() {
    this.canvas.addEventListener('mousedown', this._onMouseDown.bind(this));
    window.addEventListener('mousemove', this._onMouseMove.bind(this));
    window.addEventListener('mouseup', this._onMouseUp.bind(this));
    
    this.canvas.addEventListener('wheel', this._onWheel.bind(this), { passive: false });
    
    this.canvas.addEventListener('touchstart', this._onTouchStart.bind(this), { passive: false });
    this.canvas.addEventListener('touchmove', this._onTouchMove.bind(this), { passive: false });
    this.canvas.addEventListener('touchend', this._onTouchEnd.bind(this));
    
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  
  _onMouseDown(e) {
    if (e.button !== 0) return;
    
    this.isDragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.canvas.style.cursor = 'grabbing';
  }
  
  _onMouseMove(e) {
    if (!this.isDragging) return;
    
    const deltaX = e.clientX - this.lastX;
    const deltaY = e.clientY - this.lastY;
    
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    
    this._rotate(deltaX, deltaY);
  }
  
  _onMouseUp() {
    this.isDragging = false;
    this.canvas.style.cursor = 'grab';
  }
  
  _onWheel(e) {
    e.preventDefault();
    
    const delta = e.deltaY * this.zoomSpeed;
    this._zoom(delta);
  }
  
  _onTouchStart(e) {
    e.preventDefault();
    
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.lastX = e.touches[0].clientX;
      this.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      this.isDragging = false;
      this.isPinching = true;
      
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      this.lastPinchDistance = Math.sqrt(dx * dx + dy * dy);
    }
  }
  
  _onTouchMove(e) {
    e.preventDefault();
    
    if (this.isDragging && e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - this.lastX;
      const deltaY = e.touches[0].clientY - this.lastY;
      
      this.lastX = e.touches[0].clientX;
      this.lastY = e.touches[0].clientY;
      
      this._rotate(deltaX, deltaY);
    } else if (this.isPinching && e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      const delta = (this.lastPinchDistance - distance) * this.zoomSpeed * 2;
      this._zoom(delta);
      
      this.lastPinchDistance = distance;
    }
  }
  
  _onTouchEnd() {
    this.isDragging = false;
    this.isPinching = false;
  }
  
  _rotate(deltaX, deltaY) {
    this.ra -= deltaX * this.rotateSpeed;
    
    this.dec += deltaY * this.rotateSpeed;
    this.dec = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.dec));
    
    if (this.ra > Math.PI * 2) this.ra -= Math.PI * 2;
    if (this.ra < 0) this.ra += Math.PI * 2;
    
    this.onChange();
  }
  
  _zoom(delta) {
    this.fov += delta;
    this.fov = Math.max(this.minFov, Math.min(this.maxFov, this.fov));
    this.onChange();
  }
  
  setRaDec(ra, dec) {
    this.ra = ra;
    this.dec = dec;
    this.onChange();
  }
  
  setFov(fov) {
    this.fov = fov;
    this.onChange();
  }
  
  getRa() {
    return this.ra;
  }
  
  getDec() {
    return this.dec;
  }
  
  getFov() {
    return this.fov;
  }
  
  getRaDegrees() {
    return rad2hour(this.ra);
  }
  
  getDecDegrees() {
    return rad2deg(this.dec);
  }
  
  getFovDegrees() {
    return rad2deg(this.fov);
  }
  
  reset() {
    this.ra = 0;
    this.dec = 0;
    this.fov = Math.PI / 3;
    this.onChange();
  }
}

export class TimeController {
  constructor(options = {}) {
    this.date = options.date ? new Date(options.date) : new Date();
    this.isPlaying = false;
    this.speed = options.speed || 1;
    this.lastTimestamp = 0;
    
    this.onChange = options.onChange || (() => {});
    
    this._animate = this._animate.bind(this);
  }
  
  _animate(timestamp) {
    if (!this.isPlaying) return;
    
    if (this.lastTimestamp) {
      const delta = (timestamp - this.lastTimestamp) / 1000;
      this.date = new Date(this.date.getTime() + delta * this.speed * 1000);
      this.onChange(this.date);
    }
    
    this.lastTimestamp = timestamp;
    requestAnimationFrame(this._animate);
  }
  
  play() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.lastTimestamp = 0;
    requestAnimationFrame(this._animate);
  }
  
  pause() {
    this.isPlaying = false;
  }
  
  toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }
  
  setDate(date) {
    this.date = new Date(date);
    this.onChange(this.date);
  }
  
  setSpeed(speed) {
    this.speed = speed;
  }
  
  getDate() {
    return new Date(this.date);
  }
  
  getSpeed() {
    return this.speed;
  }
  
  getIsPlaying() {
    return this.isPlaying;
  }
  
  addDays(days) {
    this.date = new Date(this.date.getTime() + days * 24 * 60 * 60 * 1000);
    this.onChange(this.date);
  }
  
  addHours(hours) {
    this.date = new Date(this.date.getTime() + hours * 60 * 60 * 1000);
    this.onChange(this.date);
  }
  
  reset() {
    this.date = new Date();
    this.onChange(this.date);
  }
}
