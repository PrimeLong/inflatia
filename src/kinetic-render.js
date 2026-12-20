// Один буфер координат для двух колец и стержня. Нормали и блики считаются на GPU.
const vertex = `
attribute vec2 uv;
uniform mediump float t;
uniform vec2 look;
uniform mediump float part;
varying vec3 normal;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  bool bar=part==0.;
  float a=uv.x*6.2831853;
  float b=(uv.y-.5)*(bar?3.14159265:6.2831853);
  vec2 dir=vec2(cos(a),sin(a));
  vec3 n=vec3(cos(b)*dir,sin(b));
  vec3 p=bar ? (n*24.+vec3(0.,0.,uv.y<.5?-163.:163.)) : vec3(59.*dir,0.)+23.*n;
  if(bar){p=p.xzy;n=n.xzy;}
  float f=sin(t*.98),s=sin(t*.72);
  float tilt=.38+look.y*.26+.1*s;
  mat2 rx=rot(bar?-.22+look.y*.25:-part*tilt);
  mat2 ry=rot(bar?.08+look.x*.16:part*.5-.28*f+look.x*.4);
  mat2 rz=rot(bar?.61+.05*s:part*.25+.18*f);
  p.yz=rx*p.yz;n.yz=rx*n.yz;
  p.xz=ry*p.xz;n.xz=ry*n.xz;
  p.xy=rz*p.xy;n.xy=rz*n.xy;
  normal=n;
  p*=bar?1.05:1.12;
  p.xy+=part*vec2(90.,89.+sin(t*1.16)*6.);
  p.z+=bar?-12.:6.-part*f*12.;
  gl_Position=vec4(p.x/270.,-p.y/270.,-p.z/400.,1.-p.z/1000.);
}`;
const fragment = `
precision mediump float;
varying vec3 normal;
uniform mediump float part;
uniform mediump float t;
void main(){
  vec3 n=normalize(normal);
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float h=r.y+.38*r.x+.22*r.z+.14*sin(r.z*4.+t*.65);
  float rim=pow(1.-max(0.,n.z),3.);
  float highlight=max(0.,1.-abs(h+.63)*5.)+max(0.,1.-abs(h-.6)*18.)*.84+
    max(0.,1.-abs(r.x-.8)*9.)*.54+max(0.,1.-abs(h+.13)*45.)*.32;
  float env=.5+.5*cos(h*6.2+1.5+r.x*.8);
  vec3 base=part==0.?vec3(.72,.81,.78)*(.37+.53*env):vec3(.086,.85,.61)*(.15+.83*env);
  gl_FragColor=vec4(base+vec3(.047*env,0.,.12*rim)+highlight*.86+rim*.53,1.);
}`;

export function createSculpture(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const mesh = [];
  for (let i = 0; i < 72; i++) {
    for (let j = 0; j < 40; j++) {
      const a = i / 72, b = (i + 1) / 72, c = j / 40, d = (j + 1) / 40;
      mesh.push(a,c, b,c, a,d, b,c, b,d, a,d);
    }
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const time = uniform('t'), look = uniform('look'), part = uniform('part');
  return {
    draw(t, x, y) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, t);
      gl.uniform2f(look, x, y);
      for (const id of [-1, 0, 1]) {
        gl.uniform1f(part, id);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 2);
      }
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
  };
}
