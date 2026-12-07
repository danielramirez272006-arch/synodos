import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArgosAvatar } from './ArgosAvatar';

/**
 * ARGOS 3D Estilo Animado / Pixar (Chibi Plush & Vinyl Shader).
 * - Proporciones chibi fieles a la mascota animada (cabeza grande con mejillas
 *   regordetas, ojos enormes estilo Disney/Pixar sin cuencas oscuras, iluminación
 *   suave half-Lambert con sombras azul-turquesa vibrantes en vez de negro realista,
 *   animación elástica Squash & Stretch, boca cartoon limpia y colores pastel vivos).
 * - Reacciona al pasar el cursor por encima (saluda, se sonroja cariñoso,
 *   levanta una ceja curioso, se emociona o duerme) y gira 360° al arrastrar.
 */

const GESTOS_INTERACTIVOS = [
  { id: 'saludar', label: '👋 Saludar' },
  { id: 'carinoso', label: '💖 Cariñoso' },
  { id: 'emocionado', label: '🤩 Emocionado' },
  { id: 'curioso', label: '🤔 Curioso' },
  { id: 'girar', label: '🌀 Vuelta 360°' },
  { id: 'dormilon', label: '😴 Dormilón' }
];

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uLook;       // yaw, pitch
uniform vec2 uGaze;       // mirada
uniform float uHover;     // 0..1
uniform float uWave;      // 0..1 saludo
uniform float uJump;      // 0..1 salto
uniform float uSpin;      // giro 360
uniform float uTilt;      // inclinacion cabeza
uniform float uMood;      // 0=feliz, 1=saludar, 2=emocionado, 3=curioso, 4=dormilon, 5=carinoso
uniform float uBlink;     // 0..1 parpadeo
uniform float uSquash;    // factor squash & stretch Pixar

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.0001);
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

// Transforma coordenadas aplicando Squash & Stretch estilo Pixar
void transformPixar(vec3 p, out vec3 q, out vec3 hp) {
  float isSleep = (abs(uMood - 4.0) < 0.4) ? 1.0 : 0.0;
  float isExcited = (abs(uMood - 2.0) < 0.4) ? 1.0 : 0.0;
  float isLove = (abs(uMood - 5.0) < 0.4) ? 1.0 : 0.0;

  float bounceSpeed = isSleep > 0.5 ? 1.8 : (3.4 + isExcited * 3.0);
  float idleBounce = sin(uTime * bounceSpeed);
  float jumpArc = sin(uJump * 3.14159);

  q = p;
  // Movimiento vertical alegre + mecido carinoso
  q.x -= isLove * sin(uTime * 4.0) * 0.05;
  q.y -= idleBounce * (isSleep > 0.5 ? 0.02 : (0.035 + isExcited * 0.03)) + jumpArc * 0.44 - isSleep * 0.07;

  // Rotacion 3D suave
  q.yz *= rot(uLook.y * 0.6);
  q.xz *= rot(uLook.x + uSpin);

  // Squash & Stretch conservando volumen (sello clasico de animacion Pixar)
  float stretch = 1.0 + uSquash * 0.14 + idleBounce * (isSleep > 0.5 ? 0.015 : 0.03);
  float invSqrt = 1.0 / sqrt(max(stretch, 0.6));
  q.y = (q.y + 0.65) / stretch - 0.65;
  q.xz *= invSqrt;

  // Cabeza grande chibi con inclinacion expresiva
  hp = q - vec3(0.0, 0.21, 0.0);
  float tiltAngle = uTilt * 0.25 + isLove * sin(uTime * 4.0) * 0.15 + sin(uTime * 2.0) * 0.035 * (1.0 - isSleep);
  hp.xy *= rot(tiltAngle);
  hp.yz *= rot(isSleep * 0.18 - isExcited * 0.07);
}

// Materiales limpios cartoon:
// 1=pelaje chibi, 2=ojos Pixar, 4=panuelo Synodos, 5=alitas caramelo, 6=pompones antena, 8=medalla, 9=cejas
vec2 mapScene(vec3 p, out float bulbDist) {
  float isSleep = (abs(uMood - 4.0) < 0.4) ? 1.0 : 0.0;
  float isExcited = (abs(uMood - 2.0) < 0.4) ? 1.0 : 0.0;
  float isCurious = (abs(uMood - 3.0) < 0.4) ? 1.0 : 0.0;
  float isLove = (abs(uMood - 5.0) < 0.4) ? 1.0 : 0.0;
  float energy = max(isExcited, uHover * 0.6);

  vec3 q, hp;
  transformPixar(p, q, hp);

  // 1. CABEZA CHIBI SUPER REDONDITA CON MEJILLAS GORDITAS (estilo Stitch / Turning Red)
  // Ensanchamos ligeramente la mitad inferior de la cara para darle mofletes tiernos sin arrugas
  vec3 headShapeP = hp;
  headShapeP.x /= (1.0 + smoothstep(0.15, -0.25, hp.y) * 0.12);
  float dHead = sdEllipsoid(headShapeP, vec3(0.55, 0.46, 0.47));

  // Penachos laterales redonditos tipo peluche animado (2 por lado, limpios y gorditos)
  vec3 symH = vec3(abs(hp.x), hp.y, hp.z);
  float wiggle = sin(uTime * (3.8 + energy * 4.0)) * 0.03;
  float dEar1 = sdCapsule(symH, vec3(0.46, 0.06, -0.02), vec3(0.69, 0.17 + wiggle, -0.07), 0.095);
  float dEar2 = sdCapsule(symH, vec3(0.47, -0.08, -0.02), vec3(0.66, -0.08 + wiggle * 0.6, -0.06), 0.085);
  float dFur = smin(dHead, dEar1, 0.07);
  dFur = smin(dFur, dEar2, 0.065);

  // Mechoncito tierno arriba
  float dTuft = sdCapsule(hp, vec3(0.0, 0.40, 0.06), vec3(0.04, 0.54, 0.11), 0.062);
  dFur = smin(dFur, dTuft, 0.06);

  // Antenitas cortas y redondas con pompones luminosos grandes
  float sway = sin(uTime * (4.2 + energy * 3.5)) * (0.045 + energy * 0.03);
  vec3 tipL = vec3(-0.30 + sway, 0.65, 0.03);
  vec3 tipR = vec3(0.30 + sway, 0.65, 0.03);
  float dStalkL = sdCapsule(hp, vec3(-0.18, 0.39, 0.03), tipL, 0.036);
  float dStalkR = sdCapsule(hp, vec3(0.18, 0.39, 0.03), tipR, 0.036);
  dFur = smin(dFur, min(dStalkL, dStalkR), 0.04);

  float dBulbs = min(sdSphere(hp - tipL, 0.105), sdSphere(hp - tipR, 0.105));
  bulbDist = dBulbs;

  // 2. CUERPITO CHIBI COMPACTO Y REDONDITO
  float dTorso = sdEllipsoid(q - vec3(0.0, -0.36, 0.0), vec3(0.36, 0.32, 0.33));
  dFur = smin(dFur, dTorso, 0.085);

  // Patitas cortas y gorditas
  vec3 symQ = vec3(abs(q.x), q.y, q.z);
  float kick = sin(uJump * 3.14159) * 0.11;
  float dFoot = sdEllipsoid(symQ - vec3(0.175, -0.68 + kick, 0.06), vec3(0.13, 0.09, 0.155));
  dFur = smin(dFur, dFoot, 0.065);

  // Bracito izquierdo rechoncho
  float cheer = max(isExcited, isLove * 0.6) * (0.24 + 0.08 * sin(uTime * 10.0));
  vec3 handL = mix(vec3(-0.43, -0.35, 0.13), vec3(-0.46, -0.03 + cheer * 0.25, 0.20), max(isExcited, isLove * 0.45));
  float dArmL = sdCapsule(q, vec3(-0.28, -0.22, 0.05), handL, 0.092);
  dFur = smin(dFur, dArmL, 0.06);

  // Bracito derecho (saluda tiernamente al pasar el cursor!)
  float waveOsc = sin(uTime * 11.0) * 0.46 * uWave;
  vec3 handRRest = vec3(0.43, -0.35, 0.13);
  vec3 handRWave = vec3(0.48 + sin(waveOsc) * 0.14, 0.09 + abs(cos(waveOsc)) * 0.05, 0.22);
  vec3 handR = mix(handRRest, handRWave, max(uWave, isExcited));
  float dArmR = sdCapsule(q, vec3(0.28, -0.22, 0.05), handR, 0.092);
  dFur = smin(dFur, dArmR, 0.06);

  // Colita esponjosa redonda con movimiento alegre
  float wag = sin(uTime * (4.4 + energy * 5.0)) * (0.14 + energy * 0.14) * (1.0 - isSleep * 0.75);
  vec3 t1 = vec3(wag * 0.5, -0.45, -0.36);
  vec3 t2 = vec3(wag * 0.95, -0.28, -0.50);
  float dTail = smin(sdCapsule(q, vec3(0.0, -0.46, -0.22), t1, 0.125), sdSphere(q - t2, 0.155), 0.09);
  dFur = smin(dFur, dTail, 0.08);

  // 3. OJOS ENORMES ESTILO PIXAR / ANIMADO (sin cuencas hundidas!)
  float closeAmt = clamp(max(uBlink, max(isSleep, isLove)), 0.0, 1.0);
  float side = hp.x < 0.0 ? -1.0 : 1.0;
  // En modo curioso un ojo se abre un poquito mas que el otro (expresion Pixar clasica!)
  float curiousScale = 1.0 + isCurious * (side > 0.0 ? 0.11 : -0.10);
  vec3 eyeP = hp - vec3(side * 0.215, 0.015, 0.425);
  float dEyes = sdEllipsoid(eyeP, vec3(0.132 * curiousScale, mix(0.142 * curiousScale, 0.016, closeAmt), 0.065));

  // Cejas flotantes suaves y expresivas (o pestañas curvas ^ ^ / u u al cerrar los ojos)
  float browLift = isCurious * (side > 0.0 ? 0.05 : -0.015) + isExcited * 0.035 + isLove * 0.02;
  float browRot = isCurious * (side > 0.0 ? -0.22 : 0.16) + isLove * 0.18 * side;
  vec3 browP = hp - vec3(side * 0.215, 0.20 + browLift, 0.435);
  browP.xy *= rot(browRot);
  float dBrows = sdCapsule(browP, vec3(-0.062, 0.0, 0.0), vec3(0.062, 0.008, 0.0), 0.018);

  if (closeAmt > 0.55) {
    vec3 lashP = symH - vec3(0.215, 0.015, 0.465);
    float curveDir = isLove > 0.5 ? -2.4 : 2.1; // ^ ^ feliz vs u u dormido
    lashP.y += lashP.x * lashP.x * curveDir;
    float dLash = sdCapsule(lashP, vec3(-0.095, 0.0, 0.0), vec3(0.095, 0.0, 0.0), 0.020);
    dBrows = min(dBrows, dLash);
    dEyes = 99.0;
  }

  // 4. PANUELO OFICIAL SYNODOS + ESCUDO REDONDITO
  vec3 scarfP = q - vec3(0.0, -0.12, 0.09);
  float dCollar = sdTorus(scarfP * vec3(1.0, 1.6, 1.06), vec2(0.295, 0.052));
  vec3 bibP = q - vec3(0.0, -0.22, 0.325);
  float vW = max(0.022, 0.16 + bibP.y * 0.9);
  float dBib = sdEllipsoid(bibP, vec3(vW, 0.125, 0.048));
  float dBandana = smin(dCollar, dBib, 0.045);
  float dMedal = sdSphere((q - vec3(0.0, -0.205, 0.362)) * vec3(1.0, 1.0, 2.2), 0.046);

  // 5. ALITAS PASTEL ESTILO HADA / CARICATURA
  vec3 wp = vec3(abs(q.x), q.y, q.z) - vec3(0.19, -0.19, -0.22);
  float flap = sin(uTime * (5.2 + energy * 8.5 + isLove * 4.0)) * (0.24 + energy * 0.22) * (1.0 - isSleep * 0.78);
  wp.xz *= rot(-0.40 - flap);
  vec3 w1 = wp - vec3(0.21, 0.10, 0.0);
  w1.xy *= rot(0.34);
  vec3 w2 = wp - vec3(0.16, -0.07, 0.0);
  w2.xy *= rot(-0.24);
  float dWings = smin(
    sdEllipsoid(w1, vec3(0.23, 0.125, 0.034)),
    sdEllipsoid(w2, vec3(0.17, 0.10, 0.032)),
    0.05
  );

  vec2 res = vec2(dFur, 1.0);
  if (dEyes < res.x) res = vec2(dEyes, 2.0);
  if (dBandana < res.x) res = vec2(dBandana, 4.0);
  if (dWings < res.x) res = vec2(dWings, 5.0);
  if (dBulbs < res.x) res = vec2(dBulbs, 6.0);
  if (dMedal < res.x) res = vec2(dMedal, 8.0);
  if (dBrows < res.x) res = vec2(dBrows, 9.0);
  return res;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0025, 0.0);
  float g;
  return normalize(vec3(
    mapScene(p + e.xyy, g).x - mapScene(p - e.xyy, g).x,
    mapScene(p + e.yxy, g).x - mapScene(p - e.yxy, g).x,
    mapScene(p + e.yyx, g).x - mapScene(p - e.yyx, g).x
  ));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);

  // Fondo luminoso y magico estilo pelicula animada (azul cielo profundo -> turquesa suave)
  float rad = length(uv - vec2(0.0, 0.06));
  vec3 bg = mix(vec3(0.11, 0.34, 0.52), vec3(0.03, 0.10, 0.20), smoothstep(0.0, 0.95, rad));
  // Bokehs suaves flotantes estilo Pixar
  float b1 = smoothstep(0.18, 0.0, length(uv - vec2(-0.42 + sin(uTime * 0.6) * 0.05, 0.28)));
  float b2 = smoothstep(0.15, 0.0, length(uv - vec2(0.45, 0.22 + cos(uTime * 0.5) * 0.05)));
  float b3 = smoothstep(0.22, 0.0, length(uv - vec2(0.0, -0.38)));
  bg += vec3(0.25, 0.85, 1.0) * (b1 * 0.14 + b3 * 0.20) + vec3(0.95, 0.55, 0.88) * b2 * 0.12;

  vec3 ro = vec3(0.0, -0.04, 2.75);
  vec3 rd = normalize(vec3(uv, -1.60));

  float t = 0.0;
  float mat = 0.0;
  float minBulb = 99.0;
  bool hit = false;

  for (int i = 0; i < 52; i++) {
    vec3 p = ro + rd * t;
    float bDist;
    vec2 h = mapScene(p, bDist);
    minBulb = min(minBulb, max(bDist, 0.002));
    if (h.x < 0.0025) {
      mat = h.y;
      hit = true;
      break;
    }
    t += h.x * 0.92;
    if (t > 5.0) break;
  }

  vec3 col = bg;

  if (hit) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 v = -rd;

    vec3 q, hp;
    transformPixar(p, q, hp);

    float isSleep = (abs(uMood - 4.0) < 0.4) ? 1.0 : 0.0;
    float isExcited = (abs(uMood - 2.0) < 0.4) ? 1.0 : 0.0;
    float isCurious = (abs(uMood - 3.0) < 0.4) ? 1.0 : 0.0;
    float isLove = (abs(uMood - 5.0) < 0.4) ? 1.0 : 0.0;

    // ILUMINACION PIXAR TOON-SOFT (sin sombras negras realistas!)
    vec3 lKey = normalize(vec3(0.45, 0.80, 0.85));
    float halfLambert = clamp(dot(n, lKey) * 0.5 + 0.5, 0.0, 1.0);
    float softBand = smoothstep(0.18, 0.82, halfLambert);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.3);
    vec3 hVec = normalize(lKey + v);

    vec3 baseCol = vec3(0.26, 0.88, 0.96);
    float spec = pow(max(dot(n, hVec), 0.0), 20.0) * 0.18;

    if (mat < 1.5) {
      // Pelaje celeste-menta vibrante y suavecito
      baseCol = mix(vec3(0.14, 0.76, 0.92), vec3(0.52, 0.96, 1.0), clamp(q.y + 0.55, 0.0, 1.0));
      // Pancita y carita inferior crema-celeste luminosa
      float belly = 1.0 - smoothstep(0.12, 0.25, length((q - vec3(0.0, -0.38, 0.25)) * vec3(1.1, 1.0, 1.3)));
      baseCol = mix(baseCol, vec3(0.88, 0.99, 1.0), belly * 0.85);
      // Degradado lila pastel en las puntitas de las orejas
      float earLilac = smoothstep(0.52, 0.70, abs(hp.x));
      baseCol = mix(baseCol, vec3(0.72, 0.62, 1.0), earLilac * 0.55);
      // Mejillas rosadas grandes estilo anime/Pixar
      vec3 cp = vec3(abs(hp.x), hp.y, hp.z);
      float blush = 1.0 - smoothstep(0.04, 0.14, length(cp - vec3(0.35, -0.08, 0.37)));
      baseCol = mix(baseCol, vec3(1.0, 0.52, 0.68), blush * (0.68 + isLove * 0.25));
      // Cola con espiral azul electrico alegre
      if (q.z < -0.22) {
        float sw = 0.5 + 0.5 * sin(q.y * 16.0 - uTime * 3.2);
        baseCol = mix(baseCol, mix(vec3(0.24, 0.52, 1.0), vec3(0.65, 0.96, 1.0), sw), smoothstep(-0.22, -0.44, q.z) * 0.75);
      }

      // Naricita y BOCA CARTOON LIMPIA dibujada sobre la carita (cero sombra hundida rara!)
      if (hp.z > 0.35) {
        // Naricita boton
        float nose = 1.0 - smoothstep(0.016, 0.025, length((hp.xy - vec2(0.0, -0.055)) * vec2(1.0, 1.45)));
        baseCol = mix(baseCol, vec3(0.05, 0.38, 0.52), nose);

        // Boca expresiva estilo caricatura
        vec2 mp = hp.xy - vec2(0.0, -0.125);
        if (isCurious > 0.5) {
          // Boquita 'o' sorprendida/curiosa
          float oMouth = 1.0 - smoothstep(0.026, 0.034, length(mp * vec2(1.0, 0.88)));
          baseCol = mix(baseCol, vec3(0.62, 0.10, 0.26), oMouth);
        } else if (isSleep > 0.5) {
          // Boquita dormida serena
          float sMouth = 1.0 - smoothstep(0.015, 0.022, length(mp * vec2(0.8, 1.3)));
          baseCol = mix(baseCol, vec3(0.95, 0.45, 0.58), sMouth);
        } else {
          // Sonrisa feliz abierta tipo 'D' invertida con lenguita rosada!
          float mw = 0.088 + isExcited * 0.024;
          float mh = 0.058 + isExcited * 0.018;
          vec2 sp = mp;
          sp.y -= sp.x * sp.x * 1.6;
          // Media luna alegre (plana arriba, redonda abajo)
          float halfMoon = max(length(sp / vec2(mw, mh)) - 1.0, sp.y - 0.012);
          float inMouth = 1.0 - smoothstep(-0.004, 0.008, halfMoon);
          if (inMouth > 0.01) {
            vec3 mCol = vec3(0.52, 0.07, 0.20);
            // Lenguita rosada tierna en la parte baja
            float tongue = 1.0 - smoothstep(0.042, 0.052, length(sp - vec2(0.0, -mh * 0.65)));
            mCol = mix(mCol, vec3(1.0, 0.52, 0.66), tongue);
            baseCol = mix(baseCol, mCol, inMouth);
          }
        }
      }
    } else if (mat < 2.5) {
      // Ojos gigantes Pixar: borde blanco suave, iris zafiro-cian vibrante, pupila grande y doble destello
      float side = hp.x < 0.0 ? -1.0 : 1.0;
      float cScale = 1.0 + isCurious * (side > 0.0 ? 0.11 : -0.10);
      vec2 eCenter = (hp.xy - vec2(side * 0.215, 0.015)) / cScale;
      vec2 gaze = eCenter - uGaze * 0.032;
      float rCenter = length(eCenter);
      float rGaze = length(gaze);

      // Esclerotica blanca suave en el borde exterior
      vec3 eyeCol = vec3(0.96, 0.99, 1.0);
      // Iris grande zafiro -> turquesa brillante
      float irisMask = 1.0 - smoothstep(0.098, 0.108, rGaze);
      vec3 irisGrad = mix(vec3(0.22, 0.90, 1.0), vec3(0.04, 0.24, 0.62), smoothstep(0.095, 0.035, rGaze));
      eyeCol = mix(eyeCol, irisGrad, irisMask);
      // Pupila redonda profunda
      float pupilMask = 1.0 - smoothstep(0.052, 0.060, rGaze);
      eyeCol = mix(eyeCol, vec3(0.03, 0.05, 0.14), pupilMask);
      // Delineado superior tierno
      float upperLash = smoothstep(0.085, 0.115, eCenter.y + rCenter * 0.15);
      eyeCol = mix(eyeCol, vec3(0.04, 0.16, 0.28), upperLash * 0.85);
      // Brillos blancos grandes estilo Disney/Pixar (fijos a la luz para verse vivos!)
      float shine1 = 1.0 - smoothstep(0.024, 0.032, length(gaze - vec2(-0.034, 0.038)));
      float shine2 = 1.0 - smoothstep(0.011, 0.017, length(gaze - vec2(0.032, -0.032)));
      eyeCol = mix(eyeCol, vec3(1.0), clamp(shine1 + shine2, 0.0, 1.0));
      // Estrellita dorada cuando esta emocionado
      if (isExcited > 0.5) {
        float star = 1.0 - smoothstep(0.006, 0.020, min(abs(gaze.x), abs(gaze.y)) + rGaze * 0.30);
        eyeCol = mix(eyeCol, vec3(1.0, 0.94, 0.42), clamp(star, 0.0, 1.0) * 0.92);
      }
      baseCol = eyeCol;
      spec = pow(max(dot(n, hVec), 0.0), 72.0) * 0.75;
    } else if (mat < 4.5) {
      // Panuelo Synodos vino vibrante con borde rosado
      baseCol = vec3(0.44, 0.10, 0.22);
      float trim = smoothstep(0.085, 0.12, abs(q.y + 0.22) + abs(q.x) * 0.55);
      baseCol = mix(baseCol, vec3(0.98, 0.54, 0.66), trim * 0.5);
      spec = 0.15;
    } else if (mat < 5.5) {
      // Alitas pastel rosa-algodon y lila brillante
      float wGrad = clamp((q.y + 0.32) * 2.2, 0.0, 1.0);
      baseCol = mix(vec3(0.52, 0.62, 1.0), vec3(1.0, 0.58, 0.86), wGrad);
      spec = 0.35;
    } else if (mat < 6.5) {
      // Pompones amarillos calidos de las antenas
      baseCol = mix(vec3(1.0, 0.82, 0.28), vec3(1.0, 0.98, 0.80), 1.0 - fresnel);
    } else if (mat < 8.5) {
      // Escudo blanco con corazoncito/huella vino en el panuelo
      float rM = length(q.xy - vec2(0.0, -0.205));
      baseCol = mix(vec3(1.0, 0.96, 0.98), vec3(0.55, 0.11, 0.25), 1.0 - smoothstep(0.014, 0.021, rM));
      spec = 0.3;
    } else {
      // Cejas y pestañas curvas tiernas
      baseCol = vec3(0.05, 0.26, 0.40);
      spec = 0.08;
    }

    // Sombreado colorido Pixar: las sombras son azul-turquesa saturado, NUNCA gris/negro!
    if (mat > 5.5 && mat < 6.5) {
      col = baseCol;
    } else if (mat > 1.5 && mat < 2.5) {
      // Los ojos conservan su brillo limpio sin oscurecerse
      col = baseCol * (0.90 + 0.14 * softBand) + vec3(1.0) * spec;
    } else {
      vec3 colorfulShadow = baseCol * vec3(0.52, 0.74, 0.96);
      vec3 lit = mix(colorfulShadow, baseCol * 1.06, softBand);
      // Luz de borde aterciopelada (rim light celeste/rosada estilo peluche Pixar)
      vec3 rimTint = mix(vec3(0.48, 0.94, 1.0), vec3(1.0, 0.65, 0.88), isLove);
      lit += rimTint * fresnel * 0.38;
      // Brillo calido suave de las antenas sobre la coronilla
      lit += vec3(1.0, 0.90, 0.45) * clamp((hp.y - 0.12) * 1.4, 0.0, 1.0) * max(n.y, 0.0) * 0.18;
      lit += vec3(1.0) * spec;
      col = lit;
    }
  } else {
    // Sombra suave redondita flotando debajo
    float jScale = 1.0 - sin(uJump * 3.14159) * 0.4;
    float sh = exp(-length((uv - vec2(0.0, -0.41)) * vec2(2.6, 8.5)) * 2.8) * jScale;
    col = mix(col, vec3(0.02, 0.07, 0.14), sh * 0.55);
  }

  // Resplandor magico suave de los pompones de las antenas
  float pulse = 0.92 + 0.14 * sin(uTime * 4.2);
  float halo = (0.015 / (minBulb * minBulb + 0.014)) * 0.22 * pulse;
  col += vec3(1.0, 0.88, 0.40) * clamp(halo, 0.0, 0.72);

  col = pow(clamp(col, 0.0, 1.0), vec3(0.93));
  gl_FragColor = vec4(col, 1.0);
}
`;

const MOOD_MAP = {
  feliz: 0.0,
  saludar: 1.0,
  emocionado: 2.0,
  curioso: 3.0,
  pensativo: 3.0,
  dormilon: 4.0,
  carinoso: 5.0
};

export function Argos3D({
  altura = 440,
  compacto = false,
  moodExterno = null,
  onMoodChange = null
}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [webglOk, setWebglOk] = useState(true);
  const [gestoActivo, setGestoActivo] = useState('feliz');
  const [burbujaGesto, setBurbujaGesto] = useState(null);
  const [etiquetaEstado, setEtiquetaEstado] = useState(
    'Pasa el cursor sobre ARGOS • Arrastra 360° • Clic para vuelta'
  );

  const animRef = useRef({
    targetYaw: 0,
    targetPitch: 0,
    yaw: 0,
    pitch: 0,
    dragYaw: 0,
    dragging: false,
    lastDragX: 0,
    dragStartX: 0,
    gazeX: 0,
    gazeY: 0,
    hover: 0,
    targetHover: 0,
    wave: 0,
    targetWave: 0,
    tilt: 0,
    targetTilt: 0,
    jumpProgress: 0,
    jumping: false,
    spinProgress: 0,
    spinning: false,
    squash: 0,
    squashVel: 0,
    mood: 0.0,
    lastInteraction: Date.now()
  });

  const mostrarBurbuja = useCallback((icono, texto) => {
    setBurbujaGesto({ id: Date.now(), icono, texto });
  }, []);

  const impulsarSquash = (impulso = 0.9) => {
    animRef.current.squashVel = impulso;
  };

  const activarGesto = useCallback(
    (id, desdeBoton = false) => {
      const st = animRef.current;
      st.lastInteraction = Date.now();
      setGestoActivo(id);
      impulsarSquash(id === 'dormilon' ? -0.5 : 0.85);

      if (id === 'dormilon') {
        st.mood = 4.0;
        st.targetWave = 0;
        st.targetTilt = 0;
        mostrarBurbuja('💤', 'Descansando...');
        setEtiquetaEstado('ARGOS está durmiendo zZz • Pasa el cursor para despertarlo');
        if (onMoodChange) onMoodChange('dormilon');
        return;
      }

      if (id === 'carinoso') {
        st.mood = 5.0;
        st.targetWave = 0.35;
        st.targetTilt = 0.45;
        mostrarBurbuja('💖', '¡Qué rico cariño!');
        setEtiquetaEstado('ARGOS sonríe con ojitos felices 💖');
        if (onMoodChange) onMoodChange('feliz');
        return;
      }

      if (id === 'girar') {
        st.spinning = true;
        st.spinProgress = 0;
        st.jumping = true;
        st.jumpProgress = 0;
        st.mood = 2.0;
        impulsarSquash(1.2);
        mostrarBurbuja('🌀', '¡Vuelta 360°!');
        setEtiquetaEstado('¡Salto elástico 360° de ARGOS!');
        if (onMoodChange) onMoodChange('emocionado');
        return;
      }

      if (id === 'saludar') {
        st.mood = 1.0;
        st.targetWave = 1;
        st.targetTilt = -0.35;
        mostrarBurbuja('👋', '¡Pura vida!');
        setEtiquetaEstado('¡Hola! ARGOS te saluda con su patita 👋');
        if (onMoodChange) onMoodChange('feliz');
        return;
      }

      if (id === 'curioso') {
        st.mood = 3.0;
        st.targetTilt = 1.0;
        st.targetWave = 0;
        mostrarBurbuja('🤔', '¿Qué es eso?');
        setEtiquetaEstado('ARGOS levanta una ceja con curiosidad 🤔');
        if (onMoodChange) onMoodChange('curioso');
        return;
      }

      if (id === 'emocionado') {
        st.mood = 2.0;
        st.targetWave = 1;
        st.targetTilt = 0;
        if (desdeBoton) {
          st.jumping = true;
          st.jumpProgress = 0;
        }
        mostrarBurbuja('✨', '¡Vamos de paseo!');
        setEtiquetaEstado('¡ARGOS brinca de emoción! ✨');
        if (onMoodChange) onMoodChange('emocionado');
        return;
      }

      st.mood = 0.0;
      st.targetWave = 0;
      st.targetTilt = 0;
      if (onMoodChange) onMoodChange('feliz');
    },
    [mostrarBurbuja, onMoodChange]
  );

  useEffect(() => {
    if (!moodExterno) return;
    const st = animRef.current;
    st.lastInteraction = Date.now();
    st.mood = MOOD_MAP[moodExterno] ?? 0.0;
    st.targetTilt = moodExterno === 'curioso' ? 1.0 : 0;
    st.targetWave = moodExterno === 'emocionado' ? 1 : 0;
    impulsarSquash(0.7);
    setGestoActivo(moodExterno);
  }, [moodExterno]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) {
      setWebglOk(false);
      return undefined;
    }

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglOk(false);
      return undefined;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setWebglOk(false);
      return undefined;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const locs = {
      uRes: gl.getUniformLocation(prog, 'uRes'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uLook: gl.getUniformLocation(prog, 'uLook'),
      uGaze: gl.getUniformLocation(prog, 'uGaze'),
      uHover: gl.getUniformLocation(prog, 'uHover'),
      uWave: gl.getUniformLocation(prog, 'uWave'),
      uJump: gl.getUniformLocation(prog, 'uJump'),
      uSpin: gl.getUniformLocation(prog, 'uSpin'),
      uTilt: gl.getUniformLocation(prog, 'uTilt'),
      uMood: gl.getUniformLocation(prog, 'uMood'),
      uBlink: gl.getUniformLocation(prog, 'uBlink'),
      uSquash: gl.getUniformLocation(prog, 'uSquash')
    };

    const resize = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let visible = true;
    const t0 = performance.now();
    let prev = t0;

    const frame = (now) => {
      if (!visible || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const elapsed = (now - t0) / 1000;
      const st = animRef.current;

      if (st.targetHover < 0.1 && Math.abs(st.mood - 4.0) > 0.4 && Date.now() - st.lastInteraction > 14000) {
        st.mood = 4.0;
      }

      const ease = 1 - Math.exp(-8.5 * dt);
      const idleOrbit = st.targetHover < 0.1 ? Math.sin(elapsed * 0.7) * 0.20 : 0;
      st.yaw += (st.targetYaw + st.dragYaw + idleOrbit - st.yaw) * ease;
      st.pitch += (st.targetPitch - st.pitch) * ease;
      st.hover += (st.targetHover - st.hover) * ease;
      st.wave += (st.targetWave - st.wave) * ease;
      st.tilt += (st.targetTilt - st.tilt) * ease;

      // Resorte elastico Squash & Stretch (rebote juguetón tipo Pixar)
      st.squashVel += (-110 * st.squash - 11 * st.squashVel) * dt;
      st.squash += st.squashVel * dt;

      if (st.jumping) {
        st.jumpProgress += dt * 1.5;
        if (st.jumpProgress >= 1) {
          st.jumpProgress = 0;
          st.jumping = false;
          st.squashVel = -1.1; // squash suave al aterrizar!
        }
      }

      if (st.spinning) {
        st.spinProgress += dt * 1.15;
        if (st.spinProgress >= 1) {
          st.spinProgress = 0;
          st.spinning = false;
        }
      }

      const blinkCycle = elapsed % 3.4;
      const blink = blinkCycle > 3.24 ? Math.sin(((blinkCycle - 3.24) / 0.16) * Math.PI) : 0;
      const spinAngle = st.spinning ? (1 - Math.pow(1 - st.spinProgress, 3)) * Math.PI * 2 : 0;

      gl.uniform2f(locs.uRes, canvas.width, canvas.height);
      gl.uniform1f(locs.uTime, elapsed);
      gl.uniform2f(locs.uLook, st.yaw, st.pitch);
      gl.uniform2f(locs.uGaze, st.gazeX, st.gazeY);
      gl.uniform1f(locs.uHover, st.hover);
      gl.uniform1f(locs.uWave, st.wave);
      gl.uniform1f(locs.uJump, st.jumpProgress);
      gl.uniform1f(locs.uSpin, spinAngle);
      gl.uniform1f(locs.uTilt, st.tilt);
      gl.uniform1f(locs.uMood, st.mood);
      gl.uniform1f(locs.uBlink, blink);
      gl.uniform1f(locs.uSquash, st.squash);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (!rafId && visible && !document.hidden) {
        prev = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };

    const onVisibility = () => {
      if (!document.hidden) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        ([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          if (visible) startLoop();
        },
        { rootMargin: '120px' }
      );
      io.observe(canvas);
    }

    startLoop();

    return () => {
      cancelAnimationFrame(rafId);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  const handlePointerEnter = () => {
    const st = animRef.current;
    st.targetHover = 1;
    st.lastInteraction = Date.now();
    if (Math.abs(st.mood - 4.0) < 0.4) {
      st.jumping = true;
      st.jumpProgress = 0;
      activarGesto('emocionado');
    } else {
      activarGesto('saludar');
    }
  };

  const handlePointerMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const st = animRef.current;
    st.lastInteraction = Date.now();
    st.targetHover = 1;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    if (st.dragging) {
      const dx = e.clientX - st.lastDragX;
      st.lastDragX = e.clientX;
      st.dragYaw += dx * 0.013;
      return;
    }

    st.targetYaw = -nx * 0.72;
    st.targetPitch = ny * 0.34;
    st.gazeX = nx;
    st.gazeY = -ny;

    if (!st.spinning && !st.jumping) {
      if (ny < -0.35 && Math.abs(nx) < 0.32) {
        st.mood = 5.0;
        st.targetTilt = nx * 0.55;
        st.targetWave = 0.35;
        if (gestoActivo !== 'carinoso') {
          setGestoActivo('carinoso');
          impulsarSquash(0.55);
          mostrarBurbuja('💖', '¡Mimos!');
        }
      } else if (ny < -0.18 && Math.abs(nx) >= 0.32) {
        st.mood = 3.0;
        st.targetTilt = nx >= 0 ? 1.0 : -1.0;
        st.targetWave = 0.15;
        if (gestoActivo !== 'curioso') {
          setGestoActivo('curioso');
          impulsarSquash(0.5);
          mostrarBurbuja('🤔', '¿Mmm?');
        }
      } else if (Math.abs(nx) > 0.36) {
        st.mood = 1.0;
        st.targetWave = 1;
        st.targetTilt = -nx * 0.4;
        if (gestoActivo !== 'saludar') {
          setGestoActivo('saludar');
          impulsarSquash(0.5);
          mostrarBurbuja('👋', '¡Hola!');
        }
      } else {
        st.mood = 2.0;
        st.targetWave = 1;
        st.targetTilt = 0;
        if (gestoActivo !== 'emocionado') {
          setGestoActivo('emocionado');
          impulsarSquash(0.65);
          mostrarBurbuja('✨', '¡Qué alegría!');
        }
      }
    }
  };

  const handlePointerLeave = () => {
    const st = animRef.current;
    st.dragging = false;
    st.targetHover = 0;
    st.targetYaw = 0;
    st.targetPitch = 0;
    st.gazeX = 0;
    st.gazeY = 0;
    st.targetWave = 0;
    st.targetTilt = 0;
    setBurbujaGesto(null);
    if (Math.abs(st.mood - 4.0) > 0.4) {
      st.mood = 0.0;
      setGestoActivo('feliz');
    }
    setEtiquetaEstado('Pasa el cursor sobre ARGOS • Arrastra 360° • Clic para vuelta');
  };

  return (
    <div className="w-full space-y-3.5">
      <div
        ref={stageRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={(e) => {
          animRef.current.dragging = true;
          animRef.current.lastDragX = e.clientX;
          animRef.current.dragStartX = e.clientX;
        }}
        onPointerUp={(e) => {
          const moved = Math.abs(e.clientX - (animRef.current.dragStartX ?? e.clientX));
          animRef.current.dragging = false;
          if (moved < 6) activarGesto('girar', true);
        }}
        role="img"
        aria-label="Modelo 3D estilo animado Pixar de ARGOS. Pasa el cursor encima para ver sus gestos o arrástralo en 360 grados."
        className="relative w-full overflow-hidden rounded-3xl border border-cyan-300/35 bg-[#082238] shadow-[0_24px_60px_-20px_rgba(56,189,248,0.45)] cursor-grab active:cursor-grabbing select-none"
        style={{ height: compacto ? 360 : altura }}
      >
        {webglOk ? (
          <canvas ref={canvasRef} className="w-full h-full block" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#082238]">
            <ArgosAvatar mood={gestoActivo === 'saludar' || gestoActivo === 'carinoso' ? 'feliz' : gestoActivo} size={220} conFondo={false} />
          </div>
        )}

        {/* Badge superior izquierdo */}
        <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/35 backdrop-blur-md border border-cyan-200/30 text-[11px] font-bold text-cyan-50 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" />
          <span>ARGOS 3D • Animado 360°</span>
        </div>

        {/* Botón centrar */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            animRef.current.dragYaw = 0;
            activarGesto('saludar', true);
          }}
          className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-black/35 hover:bg-cyan-400/30 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-cyan-50 transition-colors cursor-pointer"
        >
          Centrar vista
        </button>

        {/* Burbuja de reacción */}
        {burbujaGesto && (
          <div
            key={burbujaGesto.id}
            className="absolute top-14 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-cyan-300/25 backdrop-blur-md border border-cyan-200/45 text-xs font-bold text-white shadow-lg pointer-events-none animate-bounce"
          >
            <span>{burbujaGesto.icono}</span>
            <span>{burbujaGesto.texto}</span>
          </div>
        )}

        {/* Guía inferior */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 text-[11px] font-medium text-cyan-50/90 pointer-events-none whitespace-nowrap max-w-[92%] truncate">
          {etiquetaEstado}
        </div>
      </div>

      {/* Chips de gestos */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {GESTOS_INTERACTIVOS.map((g) => {
          const activo = gestoActivo === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onMouseEnter={() => activarGesto(g.id, true)}
              onClick={() => activarGesto(g.id, true)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activo
                  ? 'bg-cyan-400 text-[#051824] border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.5)] scale-105'
                  : 'bg-white/10 text-cyan-100 border-cyan-300/20 hover:bg-white/20'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Argos3D;
