const STAR_VERTEX_SHADER = `#version 300 es
  in vec3 aPosition;
  in vec3 aColor;
  in float aMag;
  
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform float uPointScale;
  
  out vec3 vColor;
  
  void main() {
    vec4 viewPos = uView * vec4(aPosition, 1.0);
    gl_Position = uProjection * viewPos;
    
    float baseSize = 2.0 + pow(1.8, 5.5 - aMag);
    gl_PointSize = baseSize * uPointScale;
    
    vColor = aColor;
  }
`;

const STAR_FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  
  in vec3 vColor;
  out vec4 outColor;
  
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    
    if (dist > 0.5) {
      discard;
    }
    
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    alpha = pow(alpha, 1.5);
    
    float core = 1.0 - smoothstep(0.0, 0.15, dist);
    vec3 color = vColor * (0.7 + core * 0.5);
    
    outColor = vec4(color, alpha);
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

export class WebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { 
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false
    });
    
    if (!this.gl) {
      throw new Error('WebGL 2.0 is not supported');
    }
    
    this.gl = this.gl;
    this.starProgram = null;
    this.lineProgram = null;
    
    this.starVao = null;
    this.starPositionBuffer = null;
    this.starColorBuffer = null;
    this.starMagBuffer = null;
    this.starCount = 0;
    
    this.lineVaos = [];
    this.lineData = [];
    
    this.projectionMatrix = null;
    this.viewMatrix = null;
    this.pointScale = 1.0;
    
    this._init();
  }
  
  _init() {
    const gl = this.gl;
    
    this.starProgram = this._createProgram(STAR_VERTEX_SHADER, STAR_FRAGMENT_SHADER);
    this.lineProgram = this._createProgram(LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);
    
    this._setupStarBuffers();
    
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
    const gl = this.gl;
    
    this.resize();
    
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    if (options.showStars !== false) {
      this._renderStars();
    }
    
    this._renderLines(options);
  }
  
  _renderStars() {
    const gl = this.gl;
    
    if (!this.starCount) return;
    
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
      
      gl.bindVertexArray(lineInfo.vao);
      gl.uniform4fv(colorLoc, lineInfo.color);
      gl.lineWidth(lineInfo.lineWidth);
      gl.drawArrays(gl.LINES, 0, lineInfo.count);
    });
    
    gl.bindVertexArray(null);
  }
  
  getCanvas() {
    return this.canvas;
  }
  
  getGL() {
    return this.gl;
  }
}
