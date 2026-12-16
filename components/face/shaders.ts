import { clipStart, rig } from "./portrait-rig";

export const vertexShader = `#version 300 es
in vec2 aUv;
uniform vec2 uView;
uniform vec3 uStage;
uniform vec3 uPortrait;
uniform vec4 uGrab[4];
uniform vec2 uJolt;
out vec2 vUv;
out vec2 vStage;
out float vStretch;
void main() {
  vec2 uv = aUv;
  float stretch = 0.0;
  const float variance = ${rig.pullRadius} * ${rig.pullRadius};
  for (int i = 0; i < 4; i++) {
    vec2 drag = uGrab[i].zw;
    if (dot(drag,drag) == 0.0) continue;
    // Compose pulls, widening only along the compression axis (see deform).
    vec2 d = uv - uGrab[i].xy;
    float forward = max(0.0, dot(d,drag));
    float distance2 = dot(d,d) - forward*forward / (dot(drag,drag) + variance / (0.75*0.75));
    float w = exp(-distance2 / (2.0 * variance));
    if (drag.y < 0.0) w *= 1.0 - smoothstep(${rig.neck.collar}, ${rig.shirtEdge}, uv.y);
    uv += drag * w / uPortrait.z;
    stretch += w * length(drag);
  }
  vec2 position = uPortrait.xy + (uv + uJolt) * uPortrait.z;
  vUv = aUv;
  vStage = position;
  vStretch = stretch;
  vec2 clip = (uStage.xy + position * uStage.z) / uView * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

export const fragmentShader = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vStage;
in float vStretch;
uniform sampler2D uA;
uniform sampler2D uB;
uniform highp sampler2DArray uBlush;
uniform vec2 uBlushLayers;
uniform float uMix;
uniform vec3 uBackdrop;
uniform float uFlush;
out vec4 outColor;
vec4 flushedSkin(vec4 c, float layer, float strength) {
  vec3 rgb = c.a > 0.001 ? c.rgb/c.a : vec3(0.0);
  float mask = texture(uBlush,vec3(vUv,layer)).r;
  // Recheck full-resolution source colour at feature edges: the small mask's
  // bilinear filtering must never warm a hair, white tooth or eye pixel.
  float skin = smoothstep(0.025,0.11,rgb.g-rgb.b)
    *smoothstep(0.30,0.58,rgb.r)*smoothstep(0.075,0.20,rgb.r-rgb.g);
  float amount = 0.65*mask*skin*strength;
  // Multiplicative colour keeps the original highlight/shadow texture; use
  // red-channel headroom instead of gain to avoid clipping away highlights.
  rgb.r += (1.0-rgb.r)*0.75*amount;
  rgb.gb *= vec2(1.0)-vec2(0.55,0.38)*amount;
  return vec4(rgb*c.a,c.a);
}
void main() {
  // Tint each registered texture independently, then blend premultiplied RGBA.
  vec4 a = texture(uA,vUv), b = texture(uB,vUv);
  float strength = min(1.0, smoothstep(0.0, 1.0, uFlush) + min(vStretch*0.35, 0.2));
  if (strength > 0.0) {
    a = flushedSkin(a, uBlushLayers.x, strength);
    b = flushedSkin(b, uBlushLayers.y, strength);
  }
  vec4 c = mix(a,b,uMix);
  // Fixed stage-space clip after deformation. The crown can break the top edge.
  float distanceToEdge = length(vStage-uBackdrop.xy)-uBackdrop.z;
  float aa = max(fwidth(distanceToEdge),0.00001);
  float disc = 1.0-smoothstep(-aa*0.5,aa*0.5,distanceToEdge);
  outColor = c * (vStage.y <= ${clipStart} ? 1.0 : disc);
}`;
