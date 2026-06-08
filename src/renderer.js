const STAR_VERTEX_SHADER = `#version 300 es
  in vec3 aPosition;
  in vec3 aColor;
  in float aMag;
  
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform float uPointScale;
  
  out vec3 vColor;
  out float vMag;
  out float vBrightness;
  
  void main() {
    vec4 viewPos = uView * vec4(aPosition, 1.0);
    gl_Position = uProjection * viewPos;
    
    float mag = clamp(aMag, -2.0, 8.0);
    
    float normalizedMag = (mag + 2.0) / 10.0;
    float brightness = 1.0 - normalizedMag;
    brightness = clamp(brightness, 0.0, 1.0);
    
    float minSize = 1.5;
    float maxSize = 32.0;
    float sizeFactor = pow(brightness, 2.2);
    float pointSize = minSize + sizeFactor * (maxSize - minSize);
    
    gl_PointSize = pointSize * uPointScale;
    
    vColor = aColor;
    vMag = mag;
    vBrightness = brightness;
  }
`;

const STAR_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  in vec3 vColor;
  in float vMag;
  in float vBrightness;
  out vec4 outColor;
  
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    
    if (dist > 0.5) {
      discard;
    }
    
    float brightness = vBrightness;
    
    float core = 1.0 - smoothstep(0.0, 0.12, dist);
    float midGlow = 1.0 - smoothstep(0.08, 0.35, dist);
    float outerGlow = 1.0 - smoothstep(0.25, 0.5, dist);
    
    float brightFactor = pow(brightness, 1.5);
    
    float coreIntensity = 0.6 + core * 0.7 * brightFactor;
    float midIntensity = midGlow * 0.45 * brightFactor;
    float outerIntensity = outerGlow * 0.2 * brightFactor;
    
    float totalIntensity = coreIntensity + midIntensity + outerIntensity;
    
    float minAlpha = 0.3;
    float maxAlpha = 1.0;
    float alphaFactor = minAlpha + brightness * brightness * (maxAlpha - minAlpha);
    
    float minColor = 0.3;
    float maxColor = 1.25;
    float colorFactor = minColor + brightness * brightness * (maxColor - minColor);
    
    vec3 finalColor = vColor * totalIntensity * colorFactor;
    
    float alphaBase = 1.0 - smoothstep(0.0, 0.5, dist);
    float finalAlpha = alphaBase * alphaFactor;
    
    outColor = vec4(finalColor, finalAlpha);
  }
`;

const LINE_VERTEX_SHADER = `#version 300 es
  in vec3 aPosition;
  
  uniform mat4 uProjection;
  uniform mat4 uView;
  
  void main() {
    gl_Position = uProjection * uView * vec4(aPosition, 1.0);
  }
`;

const LINE_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  uniform vec4 uColor;
  out vec4 outColor;
  
  void main() {
    outColor = uColor;
  }
`;

const PLANET_VERTEX_SHADER = `#version 300 es
  in vec3 aPosition;
  in vec3 aColor;
  in float aSize;
  
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform float uPointScale;
  
  out vec3 vColor;
  out float vSize;
  
  void main() {
    vec4 viewPos = uView * vec4(aPosition, 1.0);
    gl_Position = uProjection * viewPos;
    
    gl_PointSize = aSize * uPointScale * 8.0;
    
    vColor = aColor;
    vSize = aSize;
  }
`;

const PLANET_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  in vec3 vColor;
  in float vSize;
  out vec4 outColor;
  
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    
    if (dist > 0.5) {
      discard;
    }
    
    vec3 color = vColor;
    
    float core = 1.0 - smoothstep(0.0, 0.3, dist);
    float glow = 1.0 - smoothstep(0.2, 0.5, dist);
    
    float intensity = core * 1.2 + glow * 0.5;
    
    vec3 finalColor = color * intensity;
    
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    
    outColor = vec4(finalColor, alpha);
  }
`;

export class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    
    this.starProgram = null;
    this.lineProgram = null;
    this.planetProgram = null;
    
    this.starVao = null;
    this.starPositionBuffer = null;
    this.starColorBuffer = null;
    this.starMagBuffer = null;
    this.starCount = 0;
    
    this.lineVaos = [];
    this.lineData = [];
    
    this.planetVao = null;
    this.planetPositionBuffer = null;
    this.planetColorBuffer = null;
    this.planetSizeBuffer = null;
    this.planetCount = 0;
    this.planetData = [];
    
    this.orbitVaos = [];
    this.orbitData = [];
    
    this.projectionMatrix = null;
    this.viewMatrix = null;
    this.pointScale = 1.0;
    
    this._initGL();
    
    if (!this.gl) {
      throw new Error('WebGL 2.0 is not supported by your browser');
    }
    
    this._init();
    this._logGLInfo();
  }
  
  _initGL() {
    this.gl = this.canvas.getContext('webgl2');
    
    if (!this.gl) {
      this.gl = this.canvas.getContext('experimental-webgl2');
    }
  }
  
  _logGLInfo() {
    const gl = this.gl;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    
    let renderer = gl.getParameter(gl.RENDERER);
    let vendor = gl.getParameter(gl.VENDOR);
    
    if (debugInfo) {
      renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
    }
    
    console.log('WebGL 2.0 Renderer:', renderer);
    console.log('WebGL Vendor:', vendor);
    console.log('WebGL Version:', gl.getParameter(gl.VERSION));
    console.log('GLSL Version:', gl.getParameter(gl.SHADING_LANGUAGE_VERSION));
  }
  
  _init() {
    const gl = this.gl;
    
    this.starProgram = this._createProgram(STAR_VERTEX_SHADER, STAR_FRAGMENT_SHADER);
    this.lineProgram = this._createProgram(LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);
    this.planetProgram = this._createProgram(PLANET_VERTEX_SHADER, PLANET_FRAGMENT_SHADER);
    
    this._setupStarBuffers();
    this._setupPlanetBuffers();
    
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    
    gl.clearColor(0.02, 0.02, 0.06, 1.0);
    
    gl.enable(gl.DEPTH_TEST);
    
    this.resize();
  }
  
  _createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    
    return shader;
  }
  
  _createProgram(vertexSource, fragmentSource) {
    const gl = this.gl;
    
    const vertexShader = this._createShader(gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = this._createShader(gl.FRAGMENT_SHADER, fragmentSource);
    
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return null;
    }
    
    return program;
  }
  
  _setupStarBuffers() {
    const gl = this.gl;
    
    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    
    const positionLoc = gl.getAttribLocation(this.starProgram, 'aPosition');
    this.starPositionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starPositionBuffer);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
    
    const colorLoc = gl.getAttribLocation(this.starProgram, 'aColor');
    this.starColorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starColorBuffer);
    gl.enableVertexAttribArray(colorLoc);
    gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 0, 0);
    
    const magLoc = gl.getAttribLocation(this.starProgram, 'aMag');
    this.starMagBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starMagBuffer);
    gl.enableVertexAttribArray(magLoc);
    gl.vertexAttribPointer(magLoc, 1, gl.FLOAT, false, 0, 0);
    
    gl.bindVertexArray(null);
  }
  
  _setupPlanetBuffers() {
    const gl = this.gl;
    
    this.planetVao = gl.createVertexArray();
    gl.bindVertexArray(this.planetVao);
    
    const positionLoc = gl.getAttribLocation(this.planetProgram, 'aPosition');
    this.planetPositionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetPositionBuffer);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
    
    const colorLoc = gl.getAttribLocation(this.planetProgram, 'aColor');
    this.planetColorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetColorBuffer);
    gl.enableVertexAttribArray(colorLoc);
    gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 0, 0);
    
    const sizeLoc = gl.getAttribLocation(this.planetProgram, 'aSize');
    this.planetSizeBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetSizeBuffer);
    gl.enableVertexAttribArray(sizeLoc);
    gl.vertexAttribPointer(sizeLoc, 1, gl.FLOAT, false, 0, 0);
    
    gl.bindVertexArray(null);
  }
  
  setPlanetData(planets) {
    const gl = this.gl;
    
    this.planetCount = planets.length;
    this.planetData = planets;
    
    const positions = new Float32Array(planets.length * 3);
    const colors = new Float32Array(planets.length * 3);
    const sizes = new Float32Array(planets.length);
    
    planets.forEach((planet, i) => {
      positions[i * 3] = planet.x;
      positions[i * 3 + 1] = planet.y;
      positions[i * 3 + 2] = planet.z;
      
      colors[i * 3] = planet.color[0];
      colors[i * 3 + 1] = planet.color[1];
      colors[i * 3 + 2] = planet.color[2];
      
      sizes[i] = planet.size;
    });
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetPositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.planetSizeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, sizes, gl.DYNAMIC_DRAW);
  }
  
  addOrbit(points, color, lineWidth = 1) {
    const gl = this.gl;
    
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    
    const positionLoc = gl.getAttribLocation(this.lineProgram, 'aPosition');
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindVertexArray(null);
    
    const orbitInfo = {
      vao,
      buffer,
      count: points.length / 3,
      color,
      lineWidth
    };
    
    this.orbitVaos.push(vao);
    this.orbitData.push(orbitInfo);
    
    return this.orbitData.length - 1;
  }
  
  clearOrbits() {
    const gl = this.gl;
    this.orbitVaos.forEach(vao => gl.deleteVertexArray(vao));
    this.orbitData.forEach(info => gl.deleteBuffer(info.buffer));
    this.orbitVaos = [];
    this.orbitData = [];
  }
  
  setStarData(positions, colors, mags) {
    const gl = this.gl;
    
    this.starCount = positions.length / 3;
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starPositionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starColorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starMagBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mags, gl.DYNAMIC_DRAW);
  }
  
  addLineSet(positions, color, lineWidth = 1) {
    const gl = this.gl;
    
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    
    const positionLoc = gl.getAttribLocation(this.lineProgram, 'aPosition');
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindVertexArray(null);
    
    const lineInfo = {
      vao,
      buffer,
      count: positions.length / 3,
      color,
      lineWidth
    };
    
    this.lineVaos.push(vao);
    this.lineData.push(lineInfo);
    
    return this.lineData.length - 1;
  }
  
  updateLineData(index, positions) {
    if (index >= this.lineData.length) return;
    
    const gl = this.gl;
    const lineInfo = this.lineData[index];
    
    gl.bindBuffer(gl.ARRAY_BUFFER, lineInfo.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    lineInfo.count = positions.length / 3;
  }
  
  clearLines() {
    const gl = this.gl;
    this.lineVaos.forEach(vao => gl.deleteVertexArray(vao));
    this.lineData.forEach(info => gl.deleteBuffer(info.buffer));
    this.lineVaos = [];
    this.lineData = [];
  }
  
  setProjectionMatrix(matrix) {
    this.projectionMatrix = matrix;
  }
  
  setViewMatrix(matrix) {
    this.viewMatrix = matrix;
  }
  
  setPointScale(scale) {
    this.pointScale = scale;
  }
  
  resize() {
    const gl = this.gl;
    const dpr = window.devicePixelRatio || 1;
    
    const width = this.canvas.clientWidth * dpr;
    const height = this.canvas.clientHeight * dpr;
    
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
  
  render(options = {}) {
    if (!this.gl) return;
    
    const gl = this.gl;
    
    this.resize();
    
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    if (options.showStars !== false) {
      this._renderStars();
    }
    
    this._renderLines(options);
    
    if (options.showOrbits !== false) {
      this._renderOrbits();
    }
    
    if (options.showPlanets !== false) {
      this._renderPlanets();
    }
  }
  
  _renderStars() {
    const gl = this.gl;
    
    if (!this.starCount || !this.starProgram || !this.starVao) return;
    
    gl.useProgram(this.starProgram);
    gl.bindVertexArray(this.starVao);
    
    const projectionLoc = gl.getUniformLocation(this.starProgram, 'uProjection');
    gl.uniformMatrix4fv(projectionLoc, false, this.projectionMatrix);
    
    const viewLoc = gl.getUniformLocation(this.starProgram, 'uView');
    gl.uniformMatrix4fv(viewLoc, false, this.viewMatrix);
    
    const scaleLoc = gl.getUniformLocation(this.starProgram, 'uPointScale');
    gl.uniform1f(scaleLoc, this.pointScale);
    
    gl.drawArrays(gl.POINTS, 0, this.starCount);
    
    gl.bindVertexArray(null);
  }
  
  _renderLines(options) {
    const gl = this.gl;
    
    if (!this.lineProgram) return;
    
    gl.useProgram(this.lineProgram);
    
    const projectionLoc = gl.getUniformLocation(this.lineProgram, 'uProjection');
    gl.uniformMatrix4fv(projectionLoc, false, this.projectionMatrix);
    
    const viewLoc = gl.getUniformLocation(this.lineProgram, 'uView');
    gl.uniformMatrix4fv(viewLoc, false, this.viewMatrix);
    
    const colorLoc = gl.getUniformLocation(this.lineProgram, 'uColor');
    
    this.lineData.forEach((lineInfo, index) => {
      if (index === 0 && options.showConstellationLines === false) return;
      if (index === 1 && options.showGrid === false) return;
      if (index === 2 && options.showBoundary === false) return;
      
      if (!lineInfo.vao) return;
      
      gl.bindVertexArray(lineInfo.vao);
      gl.uniform4fv(colorLoc, lineInfo.color);
      gl.lineWidth(lineInfo.lineWidth);
      gl.drawArrays(gl.LINES, 0, lineInfo.count);
    });
    
    gl.bindVertexArray(null);
  }
  
  _renderPlanets() {
    const gl = this.gl;
    
    if (!this.planetCount || !this.planetProgram || !this.planetVao) return;
    
    gl.useProgram(this.planetProgram);
    gl.bindVertexArray(this.planetVao);
    
    const projectionLoc = gl.getUniformLocation(this.planetProgram, 'uProjection');
    gl.uniformMatrix4fv(projectionLoc, false, this.projectionMatrix);
    
    const viewLoc = gl.getUniformLocation(this.planetProgram, 'uView');
    gl.uniformMatrix4fv(viewLoc, false, this.viewMatrix);
    
    const scaleLoc = gl.getUniformLocation(this.planetProgram, 'uPointScale');
    gl.uniform1f(scaleLoc, this.pointScale);
    
    gl.drawArrays(gl.POINTS, 0, this.planetCount);
    
    gl.bindVertexArray(null);
  }
  
  _renderOrbits() {
    const gl = this.gl;
    
    if (!this.lineProgram || this.orbitData.length === 0) return;
    
    gl.useProgram(this.lineProgram);
    
    const projectionLoc = gl.getUniformLocation(this.lineProgram, 'uProjection');
    gl.uniformMatrix4fv(projectionLoc, false, this.projectionMatrix);
    
    const viewLoc = gl.getUniformLocation(this.lineProgram, 'uView');
    gl.uniformMatrix4fv(viewLoc, false, this.viewMatrix);
    
    const colorLoc = gl.getUniformLocation(this.lineProgram, 'uColor');
    
    this.orbitData.forEach(orbitInfo => {
      if (!orbitInfo.vao) return;
      
      gl.bindVertexArray(orbitInfo.vao);
      gl.uniform4fv(colorLoc, orbitInfo.color);
      gl.lineWidth(orbitInfo.lineWidth);
      gl.drawArrays(gl.LINE_LOOP, 0, orbitInfo.count);
    });
    
    gl.bindVertexArray(null);
  }
  
  getCanvas() {
    return this.canvas;
  }
  
  getGL() {
    return this.gl;
  }
  
  getPlanetData() {
    return this.planetData;
  }
}
