import type { Area } from '../content/site';

// The posters and meshes use the same centre lines, rotation and cross-sections.
// Only draw a frame when someone changes the angle. No perpetual render loop.
const shapes = {
  atendimento: [0, 1.5, -.15, -.3, -.32, .84, .65, .125, 86],
  operacao: [1, 1, .6, .2, -.5, 1.13, .33, .126, 68],
  conhecimento: [2, 1.5, .48, -.25, .6, .84, .45, .135, 60],
};

const vertex = `#version 300 es
precision highp float;
uniform vec4 shape;
uniform vec3 rotation;
uniform vec2 view;
uniform ivec2 grid;
out vec3 point;
out vec3 normal;
out vec3 across;
out float phi;
out float occlusion;
const float TAU=6.28318530718;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 turn(vec3 p){
  p.yz=rot(rotation.x)*p.yz;
  p.xz=rot(rotation.y)*p.xz;
  p.xy=rot(rotation.z)*p.xy;
  p.xz=rot(view.y)*p.xz;
  return p;
}
vec3 curve(float t){
  if(shape.x<0.5) return vec3(sin(t)-2.*sin(2.*t),cos(t)+2.*cos(2.*t),-1.24*sin(3.*t));
  if(shape.x<1.5) return vec3(2.45*cos(t),2.45*sin(t),1.08*cos(2.*t));
  return vec3(2.65*sin(t),1.48*sin(2.*t),1.15*cos(t));
}
vec2 profile(float angle){
  vec2 pos=vec2(cos(angle),sin(angle));
  return shape.zw * sign(pos) * pow(abs(pos),vec2(shape.x<0.5 ? 1. : 0.66));
}
void main(){
  float t=TAU*float(gl_VertexID/(grid.y+1))/float(grid.x);
  phi=TAU*float(gl_VertexID%(grid.y+1))/float(grid.y);
  vec3 tangent=normalize(curve(t+.0005)-curve(t-.0005));
  vec3 a=normalize(cross(tangent,vec3(0,0,1)));
  vec3 b=cross(tangent,a);
  mat2 basis=rot(t*shape.y+.12);
  vec2 offset=basis*profile(phi);
  vec2 edge=basis*(profile(phi+.001)-profile(phi-.001));
  vec3 centre=curve(t);
  vec3 p=centre+a*offset.x+b*offset.y;
  vec3 bitangent=normalize(a*edge.x+b*edge.y);
  vec3 n=normalize(cross(bitangent,tangent));
  float ao=0.;
  for(int i=0;i<32;i++){
    vec3 ray=curve(TAU*float(i)/32.)-p;
    float dist=dot(ray,ray);
    ao+=max(0.,dot(ray,n))/(.16+dist*dist);
  }
  occlusion=exp(-1.26*ao);
  normal=turn(n);
  across=turn(bitangent);
  point=turn(p);
  gl_Position=vec4(point.xy*(2.*view.x),-point.z*.15,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 point;
in vec3 normal;
in vec3 across;
in float phi;
in float occlusion;
uniform float ridges;
out vec4 color;
float softbox(vec3 r,vec3 light,float power) {
  return pow(max(0.,dot(r,normalize(light))),power);
}
void main(){
  float t=phi*ridges;
  float strength=1.-smoothstep(1.5,4.5,fwidth(t));
  vec3 n=normalize(normal+across*(.22*sin(t)*strength));
  vec3 r=reflect(vec3(0,0,-1),n);
  float spec=.95*softbox(r,vec3(-.63,.8,.2),4.5)+.93*softbox(r,vec3(.5,.53,-.8),6.);
  spec+=.88*softbox(r,vec3(0,-.69,-.72),12.)+.8*softbox(r,vec3(.94,-.37,.12),13.);
  spec+=.9*softbox(r,vec3(-1,-.1,-.65),20.)+.24*softbox(r,vec3(-.3,-.53,.85),12.);
  float strip=r.x+.44*r.y-.18*r.z+.028*point.x+.032*point.y;
  float a=(strip+.65)/.092, b=(strip-.58)/.12;
  spec+=.42*exp(-a*a)+.35*exp(-b*b);
  float shade=.03+.22*clamp(n.y*.58-n.x*.33+.28,0.,1.)+.17*pow(1.-abs(n.z),3.)+.025*(point.y+point.z);
  float brushed=.89+strength*(.07*sin(t*2.)+.04*cos(t*3.));
  float light=(.05+occlusion*(max(0.,shade)+spec*brushed))*(.79+.21*occlusion);
  float band=mix(.74,1.-.84*pow(.5-.5*cos(t),3.),strength);
  color=vec4(vec3(light*band),1.);
}`;

export function silver(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(8 / 255, 8 / 255, 8 / 255, 1);

  const rings = 288;
  const sides = 96;
  const stride = sides + 1;
  const indices = new Uint16Array(rings * sides * 6);
  let i = 0;
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const n = ring * stride + side;
      indices.set([n, n+1, n+stride, n+stride, n+1, n+stride+1], i);
      i += 6;
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform2i(uniform('grid'), rings, sides);
  const model = uniform('shape');
  const rotation = uniform('rotation');
  const view = uniform('view');
  const ridges = uniform('ridges');
  return (area: Area, degrees: number, width: number) => {
    const [shape, twist, x, y, z, w, h, scale, count] = shapes[area];
    const pixels = Math.min(1152, Math.round(width * Math.min(devicePixelRatio, 2)));
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    gl.viewport(0, 0, pixels, pixels);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(model, shape, twist, w, h);
    gl.uniform3f(rotation, x, y, z);
    gl.uniform2f(view, scale, degrees * Math.PI / 180);
    gl.uniform1f(ridges, count);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };
}
