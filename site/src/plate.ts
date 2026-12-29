// The bevels, side walls and raised badge share one mesh. Units match
// the SVG face before projection. Z points out of the plate.
export function plateMesh() {
  const vertices: number[] = []
  function tile(half: number, radius: number, top: number, height: number, bevel: number) {
    const arcs = 10
    const perimeter = 4 * (arcs + 1)
    function point(i: number, inset: number, z: number, tilt: number) {
      const corner = Math.floor((i % perimeter) / (arcs + 1))
      const angle = (corner + (i % (arcs + 1)) / arcs) * Math.PI / 2
      const dx = Math.cos(angle), dy = Math.sin(angle)
      const x = (corner === 0 || corner === 3 ? 1 : -1) * (half-radius)
      const y = (corner < 2 ? 1 : -1) * (half-radius)
      return [x+(radius-inset)*dx, y+(radius-inset)*dy, z,
        dx*Math.sin(tilt), dy*Math.sin(tilt), Math.cos(tilt), half]
    }
    const rings = [[bevel, top, 0], [.3*bevel, top-.3*bevel, Math.PI/4],
      [0, top-bevel, Math.PI/2], [0, top-height+bevel, Math.PI/2],
      [bevel, top-height, 3*Math.PI/4]]
    const ring = (i:number, k:number) => point(i,rings[k][0],rings[k][1],rings[k][2])
    for (let i=0; i<perimeter; i++) {
      vertices.push(0,0,top,0,0,1,half, ...ring(i,0), ...ring(i+1,0))
      for (let k=1; k<rings.length; k++) {
        const a=ring(i,k-1), b=ring(i+1,k-1), c=ring(i,k), d=ring(i+1,k)
        vertices.push(...a,...c,...d, ...a,...d,...b)
      }
    }
  }
  tile(114, 10, 0, 16, 2.2)
  tile(42, 9, 2.5, 2.5, 1)
  return new Float32Array(vertices)
}

export const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float halfWidth;
uniform mat3 projection;
uniform vec2 center;
out vec3 local;
out vec3 viewNormal;
flat out float size;
void main() {
  local = position;
  size = halfWidth;
  viewNormal = projection * normal;
  vec3 p = projection * position;
  vec2 xy = (center + p.xy) / vec2(320., 272.) - 1.;
  gl_Position = vec4(xy.x, -xy.y, -p.z/320., 1.);
}`

export const fragment = `#version 300 es
precision highp float;
in vec3 local;
in vec3 viewNormal;
flat in float size;
uniform highp sampler2D bytes;
uniform int layer;
uniform float selected;
uniform float sweep;
uniform vec2 light;
uniform float gap;
out vec4 color;

float box(vec2 p, float halfWidth, float radius) {
  vec2 q = abs(p) - halfWidth + radius;
  return min(max(q.x,q.y),0.) + length(max(q,0.)) - radius;
}
float line(float d, float width, float aa) {
  return 1. - smoothstep(width-aa, width+aa, abs(d));
}
float glint(float d) {
  return 1. / (1. + d*d);
}

// Four engraved curves on the central badge, in plate coordinates.
float emblem(vec2 p, float aa) {
  float t = clamp(p.x/56.+.5, 0., 1.);
  float u = 1.-t;
  float curve = -11.*u*u*u - 117.*u*u*t - 27.*u*t*t - 27.*t*t*t;
  float dy = p.y - curve;
  float d = dy - 12.*clamp(round(dy/12.),0.,3.);
  return line(d,3.1,aa) * line(p.x,28.,aa);
}

void main() {
  vec2 p = local.xy;
  vec2 uv = p / size;
  vec3 n = normalize(viewNormal);
  float aa = max(.28, length(fwidth(p)) * .36);
  float edge = -box(p, size, size < 50. ? 9. : 10.);
  float depth = -local.z;
  float lit = max(0.,dot(n,normalize(vec3(-.55+light.x,-.85+light.y,.65))));
  float rim = 1. - abs(n.z);
  // A moving strip light reflected in the polished cobalt and glass.
  float x = uv.x + .37*uv.y + .14*sin(3.*uv.y+light.y) - light.x;
  float pass = glint((x - sweep)*6.);
  float frost = glint((x+.52)*2.6) + .36*glint((x+.15)*7.);
  float sheen = .28 + .28*sin(3.*uv.x - 1.7*uv.y + light.y) + .45*lit;
  vec3 ice = mix(vec3(.47,.64,.98),vec3(.89,.926,1.),sheen);
  vec3 blue = mix(vec3(.026,.072,.51),vec3(.125,.298,.92),sheen);
  blue += frost * vec3(.025,.255,.26) + glint((x-.78)*3.) * vec3(.21,.02,.2);
  ice += frost * vec3(.042,.085,.06);
  vec3 base = mix(ice,blue,selected);
  vec3 ink = mix(vec3(.17,.35,.77),vec3(.775,.986,1.),selected);
  vec3 rgb = base;
  if (size < 50.) {
    rgb = mix(base*.82,base,lit) + .16*glint(edge-1.65);
    rgb = mix(rgb, mix(vec3(.19,.32,.82),vec3(1.),selected),emblem(p,aa));
  } else if (depth < 1.0) {
    // 18x18 atlas rows come from the same byte map as SVG hit testing.
    vec2 grid = (p+99.) / 11.;
    ivec2 cell = ivec2(clamp(floor(grid),0.,17.));
    float value = texelFetch(bytes, cell + ivec2(0,layer*18),0).r;
    float tone = floor(round(value*255.)/64.);
    vec2 center = (fract(grid)-.5)*11.;
    float d = box(center,4.42,1.25);
    float tile = 1. - smoothstep(-aa,aa,d);
    if (max(abs(p.x),abs(p.y)) < 99. && max(abs(p.x),abs(p.y)) > 44.) {
      if (min(abs(p.x),abs(p.y)) < 88.) {
        float opacity = .06 + .085*tone + .051*tone*tone;
        rgb = mix(base,ink,tile*opacity);
        rgb += .12*line(d,.48,aa)*smoothstep(-1.,1.,-center.y);
      } else {
        float hole = length(abs(p)-93.5);
        rgb = mix(ink, rgb, smoothstep(1.,2.+aa,hole));
        rgb += .4*line(hole-3.7,.8,aa);
      }
    }
    rgb *= 1.-.21*glint((box(p-vec2(1.5),42.,9.))*.5);
    rgb = mix(rgb,ink,.62*line(edge-11.,.48,aa));
    rgb += .34*line(edge-4.5,.65,aa);
  } else {
    float side = smoothstep(-.2,.9,n.x);
    vec3 wall = mix(vec3(.25,.38,.76),vec3(.03,.053,.386),selected);
    rgb = mix(wall,base,.53*glint((depth-7.)*.4)+.26*lit);
    rgb *= 1. - .24*side;
    float along = (abs(p.x)>abs(p.y)) ? p.y : p.x;
    float pins = line(mod(along+2.,4.)-2.,.56,aa) * line(depth-8.,3.,aa);
    rgb = mix(rgb,ink,pins*.51*smoothstep(8.,13.,abs(along))*(1.-smoothstep(94.,99.,abs(along))));
    rgb += vec3(.33,.385,.48)*(line(depth-3.,.65,aa)+line(depth-12.8,.65,aa));
    rgb *= 1.-.35*line(depth-15.,.95,aa);
  }
  float highlight = pow(max(dot(n,normalize(vec3(-.43+light.x,-.57,.78))),0.),18.);
  rgb += vec3(.42,.55,.69)*highlight + vec3(.6,.74,.89)*pass*.43;
  rgb += rim*rim*vec3(.08,.158,.24) + .36*glint((edge-1.7)*2.);
  // The shadow from the plate above softens as the stack opens.
  if (layer > 0) {
    float cover = -box(p+vec2(.34,.47)*gap,114.,12.);
    float shadow = smoothstep(-gap*.36,gap*.29,cover);
    rgb *= 1.-(1.-selected*.48)*shadow*vec3(.38,.31,.145);
  }
  color = vec4(rgb,1.);
}`
