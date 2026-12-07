import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArgosAvatar } from './ArgosAvatar';

/**
 * ARGOS 3D Estilo Animado / Pixar (Chibi Plush & Vinyl Shader — Edición Pulida).
 * - Conserva intacta la estética original chibi Pixar (cabeza redondita con mofletes,
 *   ojos gigantes expresivos sin cuencas oscuras, iluminación half-Lambert con sombras
 *   azul-turquesa saturadas, pañuelo oficial Synodos, alitas pastel y antenas luminosas).
 * - Mejoras del modelo 3D y animación:
 *   • Transiciones suaves continuas entre todos los estados (sin saltos bruscos de pose).
 *   • Movimiento de boca articulado en tiempo real (sílabas, vocales abiertas/redondas,
 *     lengüita animada, dientecito cartoon superior y ligero rebote de mejillas al hablar).
 *   • Naricita botón con volumen 3D real y brillo propio, almohadillas tiernas en las patitas,
 *     oclusión ambiental colorida tipo peluche Pixar y destellos mágicos reactivos.
 *   • Nuevas animaciones fluidas: Hablar (con frases interactivas y sincronización con voz),
 *     Bailar con ritmo alegre, respiración orgánica, micro-sacadas oculares y doble parpadeo.
 */

const GESTOS_INTERACTIVOS = [
  { id: 'hablar', label: '💬 Hablar' },
  { id: 'saludar', label: '👋 Saludar' },
  { id: 'bailar', label: '🎵 Bailar' },
  { id: 'carinoso', label: '💖 Cariñoso' },
  { id: 'emocionado', label: '🤩 Emocionado' },
  { id: 'curioso', label: '🤔 Curioso' },
  { id: 'girar', label: '🌀 Vuelta 360°' },
  { id: 'dormilon', label: '😴 Dormilón' }
];

const FRASES_ARGOS = [
  '¡Pura vida! Soy ARGOS, tu copiloto pet-friendly 🐾',
  '¡Mis antenitas revisan el clima del asfalto por ti! ☀️',
  '¿Vamos hoy a una terraza pet-friendly verificada? ☕',
  '¡Recuerda llevar agüita fresca en cada paseo! 💧'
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
uniform vec2 uLook;        // yaw, pitch
uniform vec2 uGaze;        // mirada con micro-sacadas
uniform float uHover;      // 0..1
uniform float uWave;       // 0..1 saludo bracito derecho
uniform float uJump;       // 0..1 salto
uniform float uSpin;       // giro 360
uniform float uTilt;       // inclinacion cabeza
uniform vec4 uWeights;     // x=emocionado, y=curioso, z=dormilon, w=carinoso (interpolados!)
uniform float uDance;      // 0..1 baile ritmico
uniform float uTalkOpen;   // 0..1 apertura vertical de boca al hablar
uniform float uTalkRound;  // 0..1 redondeo vocal ('o'/'u' vs 'a'/'e')
uniform float uTalkActive; // 0..1 gesto corporal al hablar
uniform float uBlink;      // 0..1 parpadeo natural
uniform float uSquash;     // factor squash & stretch Pixar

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

// Transforma coordenadas aplicando Squash & Stretch, respiracion y ritmo estilo Pixar
void transformPixar(vec3 p, out vec3 q, out vec3 hp) {
  float isExcited = uWeights.x;
  float isSleep = uWeights.z;
  float isLove = uWeights.w;

  float bounceSpeed = mix(3.4 + isExcited * 2.8 + uDance * 3.4, 1.75, isSleep);
  float idleBounce = sin(uTime * bounceSpeed);
  float danceBeat = sin(uTime * 6.8);
  float danceGroove = abs(cos(uTime * 6.8));
  float jumpArc = sin(uJump * 3.14159);

  q = p;
  // Mecido lateral carinoso + groove de baile + micro-expresividad al hablar
  q.x -= isLove * sin(uTime * 3.8) * 0.048
       + uDance * danceBeat * 0.095
       + uTalkActive * sin(uTime * 5.2) * 0.018;

  q.y -= idleBounce * mix(0.032 + isExcited * 0.028, 0.018, isSleep)
       + uDance * (danceGroove * 0.065 - 0.02)
       + jumpArc * 0.44
       - isSleep * 0.068;

  // Rotacion 3D suave + pequeno giro de cadera al bailar
  q.yz *= rot(uLook.y * 0.6);
  q.xz *= rot(uLook.x + uSpin + uDance * danceBeat * 0.18);

  // Squash & Stretch conservando volumen (sello clasico de animacion Pixar)
  float stretch = 1.0
    + uSquash * 0.14
    + idleBounce * mix(0.028, 0.014, isSleep)
    + uDance * (danceGroove - 0.5) * 0.075;
  float invSqrt = 1.0 / sqrt(max(stretch, 0.62));
  q.y = (q.y + 0.65) / stretch - 0.65;
  q.xz *= invSqrt;

  // Cabeza grande chibi con inclinacion expresiva y seguimiento fluido (overlap)
  hp = q - vec3(0.0, 0.21, 0.0);
  float talkNod = uTalkActive * (sin(uTime * 7.5) * 0.032 + uTalkOpen * 0.025);
  float tiltAngle = uTilt * 0.25
    + isLove * sin(uTime * 3.8) * 0.14
    + uDance * danceBeat * 0.19
    + sin(uTime * 2.0) * 0.032 * (1.0 - isSleep)
    + talkNod * 0.55;
  hp.xy *= rot(tiltAngle);
  hp.yz *= rot(isSleep * 0.18 - isExcited * 0.065 - talkNod);
}

// Materiales cartoon pulidos:
// 1=pelaje chibi, 2=ojos Pixar, 3=almohadillas patitas, 4=panuelo Synodos,
// 5=alitas caramelo, 6=pompones antena, 7=naricita boton 3D, 8=medalla, 9=cejas
vec2 mapScene(vec3 p, out float bulbDist) {
  float isExcited = uWeights.x;
  float isCurious = uWeights.y;
  float isSleep = uWeights.z;
  float isLove = uWeights.w;
  float energy = clamp(max(max(isExcited, uDance * 0.9), max(uHover * 0.55, uTalkActive * 0.45)), 0.0, 1.0);

  vec3 q, hp;
  transformPixar(p, q, hp);

  // 1. CABEZA CHIBI SUPER REDONDITA CON MEJILLAS GORDITAS + REBOTE DE MANDIBULA AL HABLAR
  vec3 headShapeP = hp;
  float jawMove = uTalkOpen * (0.036 - 0.010 * uTalkRound);
  float lowerMask = smoothstep(0.06, -0.32, hp.y);
  headShapeP.y += jawMove * lowerMask * 0.65;
  headShapeP.x /= (1.0 + smoothstep(0.16, -0.25, hp.y) * (0.125 + uTalkOpen * 0.022 * (1.0 - uTalkRound)));
  float dHead = sdEllipsoid(headShapeP, vec3(0.55, 0.46, 0.47));

  // Hocico/moflete frontal sutil en 3D para que de perfil tenga volumen tierno tipo peluche Pixar
  vec3 muzzleP = hp - vec3(0.0, -0.095 - jawMove * 0.35, 0.405);
  float dMuzzle = sdEllipsoid(muzzleP, vec3(0.185, 0.105 + jawMove * 0.22, 0.085));
  dHead = smin(dHead, dMuzzle, 0.085);

  // Penachos laterales redonditos con inercia secundaria (secondary motion)
  vec3 symH = vec3(abs(hp.x), hp.y, hp.z);
  float wiggle = sin(uTime * (3.8 + energy * 4.2) - 0.5) * (0.032 + energy * 0.024);
  float dEar1 = sdCapsule(symH, vec3(0.46, 0.06, -0.02), vec3(0.695, 0.175 + wiggle, -0.07), 0.096);
  float dEar2 = sdCapsule(symH, vec3(0.47, -0.08, -0.02), vec3(0.665, -0.08 + wiggle * 0.65, -0.06), 0.086);
  float dFur = smin(dHead, dEar1, 0.072);
  dFur = smin(dFur, dEar2, 0.065);

  // Mechoncito tierno arriba con ligero balanceo
  float tuftBob = sin(uTime * 3.6) * 0.015 * (1.0 - isSleep * 0.7);
  float dTuft = sdCapsule(hp, vec3(0.0, 0.40, 0.06), vec3(0.04 + tuftBob, 0.545, 0.11), 0.063);
  dFur = smin(dFur, dTuft, 0.06);

  // Antenitas cortas y redondas con pompones luminosos grandes y retraso elastico
  float sway = sin(uTime * (4.2 + energy * 3.5) - 0.35) * (0.046 + energy * 0.035) + uDance * sin(uTime * 6.8) * 0.05;
  vec3 tipL = vec3(-0.30 + sway, 0.655, 0.03);
  vec3 tipR = vec3(0.30 + sway, 0.655, 0.03);
  float dStalkL = sdCapsule(hp, vec3(-0.18, 0.39, 0.03), tipL, 0.036);
  float dStalkR = sdCapsule(hp, vec3(0.18, 0.39, 0.03), tipR, 0.036);
  dFur = smin(dFur, min(dStalkL, dStalkR), 0.042);

  float bulbScale = 0.106 + 0.007 * sin(uTime * 5.0 + energy * 3.0);
  float dBulbs = min(sdSphere(hp - tipL, bulbScale), sdSphere(hp - tipR, bulbScale));
  bulbDist = dBulbs;

  // 2. CUERPITO CHIBI COMPACTO CON RESPIRACION ORGANICA EN LA PANCITA
  float breath = sin(uTime * mix(2.6, 1.45, isSleep)) * (0.010 + isSleep * 0.008);
  float dTorso = sdEllipsoid(q - vec3(0.0, -0.36, breath * 0.5), vec3(0.36 + breath, 0.32, 0.33 + breath * 1.3));
  dFur = smin(dFur, dTorso, 0.085);

  // Patitas cortas y gorditas con pasitos al bailar y patadita al saltar
  float kick = sin(uJump * 3.14159) * 0.115;
  float stepL = uDance * max(0.0, sin(uTime * 6.8)) * 0.075;
  float stepR = uDance * max(0.0, -sin(uTime * 6.8)) * 0.075;
  vec3 footPosL = vec3(-0.175, -0.68 + kick + stepL, 0.06 + stepL * 0.35);
  vec3 footPosR = vec3(0.175, -0.68 + kick + stepR, 0.06 + stepR * 0.35);
  float dFootL = sdEllipsoid(q - footPosL, vec3(0.13, 0.09, 0.155));
  float dFootR = sdEllipsoid(q - footPosR, vec3(0.13, 0.09, 0.155));
  dFur = smin(dFur, min(dFootL, dFootR), 0.065);

  // Almohadillas rosadas tiernas debajo de las patitas (visibles al saltar, bailar o inclinar!)
  float dPadL = sdEllipsoid(q - (footPosL + vec3(0.0, -0.056, 0.035)), vec3(0.068, 0.032, 0.075));
  float dPadR = sdEllipsoid(q - (footPosR + vec3(0.0, -0.056, 0.035)), vec3(0.068, 0.032, 0.075));
  float dPads = min(dPadL, dPadR);

  // Bracito izquierdo rechoncho (acompaña al hablar, emocionarse, bailar o dar cariño)
  float cheer = max(isExcited, isLove * 0.6) * (0.24 + 0.08 * sin(uTime * 10.0));
  vec3 handLRest = vec3(-0.43, -0.35, 0.13);
  vec3 handLCheer = vec3(-0.46, -0.03 + cheer * 0.25, 0.20);
  vec3 handLTalk = vec3(-0.44, -0.17 + sin(uTime * 7.2) * 0.055, 0.23);
  vec3 handLDance = vec3(-0.47 - cos(uTime * 6.8) * 0.05, -0.10 + sin(uTime * 6.8) * 0.13, 0.21);
  vec3 handL = mix(handLRest, handLCheer, clamp(max(isExcited, isLove * 0.45), 0.0, 1.0));
  handL = mix(handL, handLTalk, uTalkActive * 0.85);
  handL = mix(handL, handLDance, uDance);
  float dArmL = sdCapsule(q, vec3(-0.28, -0.22, 0.05), handL, 0.092);
  dFur = smin(dFur, dArmL, 0.06);

  // Bracito derecho (saluda tiernamente, gesticula al hablar y baila!)
  float waveOsc = sin(uTime * 11.0) * 0.46 * uWave;
  vec3 handRRest = vec3(0.43, -0.35, 0.13);
  vec3 handRWave = vec3(0.48 + sin(waveOsc) * 0.14, 0.09 + abs(cos(waveOsc)) * 0.05, 0.22);
  vec3 handRTalk = vec3(0.45, -0.15 + cos(uTime * 8.1) * 0.06, 0.24);
  vec3 handRDance = vec3(0.47 + cos(uTime * 6.8) * 0.05, -0.10 - sin(uTime * 6.8) * 0.13, 0.21);
  vec3 handR = mix(handRRest, handRWave, clamp(max(uWave, isExcited), 0.0, 1.0));
  handR = mix(handR, handRTalk, uTalkActive * (1.0 - uWave * 0.6));
  handR = mix(handR, handRDance, uDance);
  float dArmR = sdCapsule(q, vec3(0.28, -0.22, 0.05), handR, 0.092);
  dFur = smin(dFur, dArmR, 0.06);

  // Colita esponjosa redonda con movimiento alegre
  float wag = sin(uTime * (4.4 + energy * 5.2)) * (0.14 + energy * 0.15) * (1.0 - isSleep * 0.75);
  vec3 t1 = vec3(wag * 0.5, -0.45, -0.36);
  vec3 t2 = vec3(wag * 0.95, -0.28, -0.50);
  float dTail = smin(sdCapsule(q, vec3(0.0, -0.46, -0.22), t1, 0.125), sdSphere(q - t2, 0.155), 0.09);
  dFur = smin(dFur, dTail, 0.08);

  // Naricita boton 3D pequeñita y brillante sobre el hocico
  vec3 noseP = hp - vec3(0.0, -0.053 - jawMove * 0.10, 0.486);
  float dNose = sdEllipsoid(noseP, vec3(0.030, 0.021, 0.019));

  // 3. OJOS ENORMES ESTILO PIXAR / ANIMADO (sin cuencas hundidas!)
  float closeAmt = clamp(max(uBlink, max(isSleep, isLove)), 0.0, 1.0);
  float side = hp.x < 0.0 ? -1.0 : 1.0;
  float curiousScale = 1.0 + isCurious * (side > 0.0 ? 0.11 : -0.10);
  vec3 eyeP = hp - vec3(side * 0.215, 0.018, 0.425);
  float dEyes = sdEllipsoid(eyeP, vec3(0.132 * curiousScale, mix(0.142 * curiousScale, 0.016, closeAmt), 0.066));

  // Cejas flotantes suaves y expresivas (se elevan sutilmente al hablar/cantar!)
  float browLift = isCurious * (side > 0.0 ? 0.052 : -0.015)
    + isExcited * 0.035
    + isLove * 0.02
    + uTalkOpen * 0.022
    + uDance * 0.025;
  float browRot = isCurious * (side > 0.0 ? -0.22 : 0.16) + isLove * 0.18 * side;
  vec3 browP = hp - vec3(side * 0.215, 0.20 + browLift, 0.436);
  browP.xy *= rot(browRot);
  float dBrows = sdCapsule(browP, vec3(-0.062, 0.0, 0.0), vec3(0.062, 0.008, 0.0), 0.018);

  if (closeAmt > 0.55) {
    vec3 lashP = symH - vec3(0.215, 0.018, 0.466);
    float curveDir = isLove > 0.5 ? -2.4 : 2.1; // ^ ^ feliz vs u u dormido
    lashP.y += lashP.x * lashP.x * curveDir;
    float dLash = sdCapsule(lashP, vec3(-0.095, 0.0, 0.0), vec3(0.095, 0.0, 0.0), 0.020);
    dBrows = min(dBrows, dLash);
    dEyes = 99.0;
  }

  // 4. PANUELO OFICIAL SYNODOS + ESCUDO REDONDITO
  vec3 scarfP = q - vec3(0.0, -0.12, 0.09);
  float dCollar = sdTorus(scarfP * vec3(1.0, 1.6, 1.06), vec2(0.296, 0.053));
  vec3 bibP = q - vec3(0.0, -0.22, 0.326);
  float vW = max(0.022, 0.162 + bibP.y * 0.9);
  float dBib = sdEllipsoid(bibP, vec3(vW, 0.126, 0.049));
  float dBandana = smin(dCollar, dBib, 0.045);
  float dMedal = sdSphere((q - vec3(0.0, -0.205, 0.364)) * vec3(1.0, 1.0, 2.2), 0.047);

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
  if (dPads < res.x) res = vec2(dPads, 3.0);
  if (dEyes < res.x) res = vec2(dEyes, 2.0);
  if (dNose < res.x) res = vec2(dNose, 7.0);
  if (dBandana < res.x) res = vec2(dBandana, 4.0);
  if (dWings < res.x) res = vec2(dWings, 5.0);
  if (dBulbs < res.x) res = vec2(dBulbs, 6.0);
  if (dMedal < res.x) res = vec2(dMedal, 8.0);
  if (dBrows < res.x) res = vec2(dBrows, 9.0);
  return res;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0022, 0.0);
  float g;
  return normalize(vec3(
    mapScene(p + e.xyy, g).x - mapScene(p - e.xyy, g).x,
    mapScene(p + e.yxy, g).x - mapScene(p - e.yxy, g).x,
    mapScene(p + e.yyx, g).x - mapScene(p - e.yyx, g).x
  ));
}

// Oclusion ambiental suave (4 muestras rapidas) para dar volumen de peluche Pixar sin sombras negras
float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  float dummy;
  for (int i = 0; i < 4; i++) {
    float h = 0.02 + 0.055 * float(i);
    float d = mapScene(pos + h * nor, dummy).x;
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 1.8 * occ, 0.45, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);

  float isExcited = uWeights.x;
  float isCurious = uWeights.y;
  float isSleep = uWeights.z;
  float isLove = uWeights.w;

  // Fondo luminoso y magico estilo pelicula animada (azul cielo profundo -> turquesa suave)
  float rad = length(uv - vec2(0.0, 0.06));
  vec3 bg = mix(vec3(0.11, 0.35, 0.54), vec3(0.03, 0.10, 0.20), smoothstep(0.0, 0.96, rad));
  // Bokehs suaves flotantes estilo Pixar + chispitas reactivas
  float b1 = smoothstep(0.19, 0.0, length(uv - vec2(-0.42 + sin(uTime * 0.65) * 0.06, 0.27 + cos(uTime * 0.5) * 0.03)));
  float b2 = smoothstep(0.16, 0.0, length(uv - vec2(0.45 + cos(uTime * 0.55) * 0.04, 0.22 + sin(uTime * 0.5) * 0.05)));
  float b3 = smoothstep(0.24, 0.0, length(uv - vec2(0.0, -0.37)));
  float b4 = smoothstep(0.09, 0.0, length(uv - vec2(-0.32, -0.22 + sin(uTime * 1.1) * 0.05)));
  float b5 = smoothstep(0.08, 0.0, length(uv - vec2(0.35, -0.18 + cos(uTime * 1.25) * 0.05)));
  float festive = clamp(isExcited + uDance + isLove * 0.6, 0.0, 1.0);
  bg += vec3(0.25, 0.86, 1.0) * (b1 * 0.15 + b3 * 0.21 + b4 * 0.10 * (0.5 + festive))
      + vec3(0.96, 0.56, 0.88) * (b2 * 0.13 + b5 * 0.12 * (0.4 + festive));

  vec3 ro = vec3(0.0, -0.04, 2.75);
  vec3 rd = normalize(vec3(uv, -1.60));

  float t = 0.0;
  float mat = 0.0;
  float minBulb = 99.0;
  bool hit = false;

  for (int i = 0; i < 58; i++) {
    vec3 p = ro + rd * t;
    float bDist;
    vec2 h = mapScene(p, bDist);
    minBulb = min(minBulb, max(bDist, 0.002));
    if (h.x < 0.002) {
      mat = h.y;
      hit = true;
      break;
    }
    t += h.x * 0.90;
    if (t > 5.2) break;
  }

  vec3 col = bg;

  if (hit) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 v = -rd;
    float ao = calcAO(p, n);

    vec3 q, hp;
    transformPixar(p, q, hp);

    // ILUMINACION PIXAR TOON-SOFT (sin sombras negras realistas!)
    vec3 lKey = normalize(vec3(0.45, 0.80, 0.85));
    float halfLambert = clamp(dot(n, lKey) * 0.5 + 0.5, 0.0, 1.0);
    float softBand = smoothstep(0.16, 0.82, halfLambert);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.3);
    vec3 hVec = normalize(lKey + v);

    vec3 baseCol = vec3(0.26, 0.88, 0.96);
    float spec = pow(max(dot(n, hVec), 0.0), 22.0) * 0.18;

    if (mat < 1.5) {
      // Pelaje celeste-menta vibrante y suavecito
      baseCol = mix(vec3(0.14, 0.76, 0.92), vec3(0.54, 0.96, 1.0), clamp(q.y + 0.55, 0.0, 1.0));
      // Pancita y carita inferior crema-celeste luminosa
      float belly = 1.0 - smoothstep(0.12, 0.26, length((q - vec3(0.0, -0.38, 0.25)) * vec3(1.1, 1.0, 1.3)));
      baseCol = mix(baseCol, vec3(0.89, 0.99, 1.0), belly * 0.86);
      // Suave luz clara en el hocico frontal
      float muzzleGlow = 1.0 - smoothstep(0.06, 0.21, length((hp - vec3(0.0, -0.10, 0.43)) * vec3(1.0, 1.25, 1.2)));
      baseCol = mix(baseCol, vec3(0.80, 0.98, 1.0), muzzleGlow * 0.42);
      // Degradado lila pastel en las puntitas de las orejas
      float earLilac = smoothstep(0.52, 0.70, abs(hp.x));
      baseCol = mix(baseCol, vec3(0.72, 0.62, 1.0), earLilac * 0.56);
      // Puntitas rosadas suaves en las manitas
      float pawTip = 1.0 - smoothstep(0.36, 0.50, abs(q.x));
      baseCol = mix(baseCol, vec3(0.74, 0.97, 1.0), (1.0 - pawTip) * 0.18);
      // Mejillas rosadas grandes estilo anime/Pixar (se iluminan al sonreir o hablar!)
      vec3 cp = vec3(abs(hp.x), hp.y, hp.z);
      float blush = 1.0 - smoothstep(0.04, 0.145, length(cp - vec3(0.345, -0.078, 0.375)));
      baseCol = mix(baseCol, vec3(1.0, 0.50, 0.68), blush * clamp(0.68 + isLove * 0.26 + uDance * 0.14 + uTalkOpen * 0.10, 0.0, 1.0));
      // Cola con espiral azul electrico alegre
      if (q.z < -0.22) {
        float sw = 0.5 + 0.5 * sin(q.y * 16.0 - uTime * 3.4);
        baseCol = mix(baseCol, mix(vec3(0.24, 0.52, 1.0), vec3(0.66, 0.96, 1.0), sw), smoothstep(-0.22, -0.44, q.z) * 0.76);
      }

      // ================================================================
      // BOCA ANIMADA EXPRESIVA ESTILO PIXAR (HABLA, CANTA, RESPIRA Y SONRÍE)
      // ================================================================
      if (hp.z > 0.34) {
        float jawShift = uTalkOpen * 0.016;
        vec2 mp = hp.xy - vec2(0.0, -0.128 - jawShift);

        // 1. Forma hablada / cantada + sonrisa base combinadas suavemente
        float idleBreathOpen = 0.5 + 0.5 * sin(uTime * 2.4);
        float talkAmt = clamp(uTalkOpen, 0.0, 1.0);

        // Ancho y alto dinamicos segun vocales (uTalkRound=1 -> 'o'/'u', uTalkRound=0 -> 'a'/'e')
        float baseW = mix(0.086 + isExcited * 0.024 + uDance * 0.016, 0.032, isCurious);
        baseW = mix(baseW, 0.020 + idleBreathOpen * 0.005, isSleep);
        float talkW = mix(0.098, 0.046, uTalkRound);
        float mw = mix(baseW, talkW, clamp(uTalkActive * 0.75 + talkAmt * 0.5, 0.0, 1.0));

        float baseH = mix(0.052 + isExcited * 0.020 + uDance * 0.016 + idleBreathOpen * 0.005, 0.032, isCurious);
        baseH = mix(baseH, 0.015 + idleBreathOpen * 0.007, isSleep);
        float talkH = 0.016 + talkAmt * 0.072;
        float mh = mix(baseH, talkH, clamp(uTalkActive * 0.85 + talkAmt * 0.35, 0.0, 1.0));

        // Curvatura de sonrisa (sonrie en 'a'/'e'/feliz, y se redondea en 'o'/curioso/dormido)
        float roundMode = clamp(max(max(isCurious, isSleep), uTalkRound * talkAmt), 0.0, 1.0);
        vec2 sp = mp;
        sp.y -= sp.x * sp.x * mix(1.65, 0.25, roundMode);

        // Labio superior plano-curvo en sonrisa vs ovalado completo en vocal 'o'/dormido/curioso
        float ellipseDist = length(sp / vec2(max(mw, 0.012), max(mh, 0.010))) - 1.0;
        float flatTop = sp.y - mix(0.012 + talkAmt * 0.016, 0.08, roundMode);
        float mouthSDF = max(ellipseDist, flatTop);

        // Cuando la boca se cierra casi por completo entre silabas ('m'/'p'/'b'), mostramos linea de sonrisa tierna
        float closedSmileMask = (1.0 - smoothstep(0.016, 0.030, mh)) * (1.0 - isSleep * 0.7);
        float smileArc = abs(sp.y + 0.004) - 0.0055;
        float smileSpan = abs(sp.x) - mw * 0.88;
        float thinSmile = 1.0 - smoothstep(-0.002, 0.004, max(smileArc, smileSpan));

        // Borde suave exterior del labio (da sensacion de relieve 3D en el vinilo/peluche)
        float lipRim = (1.0 - smoothstep(0.0, 0.022, abs(mouthSDF))) * smoothstep(0.018, 0.032, mh);
        baseCol = mix(baseCol, baseCol * 1.10 + vec3(0.04, 0.08, 0.10), lipRim * 0.45);

        float inMouth = (1.0 - smoothstep(-0.004, 0.008, mouthSDF)) * smoothstep(0.015, 0.026, mh);
        if (inMouth > 0.01) {
          // Cavidad bucal color vino calido con gradiente interno
          vec3 mCol = mix(vec3(0.38, 0.04, 0.15), vec3(0.58, 0.09, 0.24), clamp((sp.y + mh) / max(mh * 2.0, 0.02), 0.0, 1.0));

          // Lenguita rosada animada que sube y vibra suavemente con las silabas!
          float tongueBob = sin(uTime * 13.0) * 0.004 * talkAmt;
          float tongueR = mw * 0.56;
          float tongue = 1.0 - smoothstep(tongueR * 0.78, tongueR, length((sp - vec2(0.0, -mh * 0.58 + tongueBob)) * vec2(0.85, 1.15)));
          mCol = mix(mCol, mix(vec3(0.96, 0.44, 0.60), vec3(1.0, 0.64, 0.75), clamp((sp.y + mh) * 10.0, 0.0, 1.0)), tongue * (1.0 - isSleep * 0.5));

          // Dientecito superior blanco redondeado estilo Pixar cuando abre la boca alegremente
          float showTeeth = smoothstep(0.032, 0.052, mh) * (1.0 - roundMode * 0.65);
          float teethMask = (1.0 - smoothstep(0.002, 0.008, abs(sp.x) - mw * 0.42))
                          * smoothstep(0.001, 0.009, sp.y - (0.002 + talkAmt * 0.004));
          mCol = mix(mCol, vec3(0.98, 0.99, 1.0), clamp(teethMask * showTeeth, 0.0, 1.0));

          baseCol = mix(baseCol, mCol, inMouth);
        }

        // Linea tierna de sonrisa cuando cierra los labios entre palabras
        baseCol = mix(baseCol, vec3(0.06, 0.34, 0.48), clamp(thinSmile * closedSmileMask, 0.0, 1.0) * 0.85);
      }
    } else if (mat < 2.5) {
      // Ojos gigantes Pixar: borde blanco suave, iris zafiro-cian vibrante, pupila grande y doble destello
      float side = hp.x < 0.0 ? -1.0 : 1.0;
      float cScale = 1.0 + isCurious * (side > 0.0 ? 0.11 : -0.10);
      vec2 eCenter = (hp.xy - vec2(side * 0.215, 0.018)) / cScale;
      vec2 gaze = eCenter - uGaze * 0.033;
      float rCenter = length(eCenter);
      float rGaze = length(gaze);

      vec3 eyeCol = vec3(0.97, 0.99, 1.0);
      // Iris grande zafiro -> turquesa brillante con sutiles fibras radiales estilo Pixar
      float irisMask = 1.0 - smoothstep(0.098, 0.108, rGaze);
      float safeGx = abs(gaze.x) < 0.0001 ? 0.0001 : gaze.x;
      float angle = atan(gaze.y, safeGx);
      float fibers = 0.5 + 0.5 * sin(angle * 18.0);
      vec3 irisOuter = vec3(0.04, 0.24, 0.64);
      vec3 irisInner = mix(vec3(0.20, 0.88, 1.0), vec3(0.45, 0.97, 1.0), fibers * 0.28);
      vec3 irisGrad = mix(irisInner, irisOuter, smoothstep(0.036, 0.096, rGaze));
      eyeCol = mix(eyeCol, irisGrad, irisMask);

      // Pupila redonda profunda (se dilata ligeramente con cariño o emocion!)
      float pupilR = 0.052 + (isExcited + isLove) * 0.005;
      float pupilMask = 1.0 - smoothstep(pupilR, pupilR + 0.008, rGaze);
      eyeCol = mix(eyeCol, vec3(0.03, 0.05, 0.14), pupilMask);

      // Delineado superior tierno
      float upperLash = smoothstep(0.085, 0.115, eCenter.y + rCenter * 0.15);
      eyeCol = mix(eyeCol, vec3(0.04, 0.16, 0.28), upperLash * 0.85);

      // Brillos blancos grandes estilo Disney/Pixar
      float shine1 = 1.0 - smoothstep(0.024, 0.032, length(gaze - vec2(-0.034, 0.038)));
      float shine2 = 1.0 - smoothstep(0.011, 0.017, length(gaze - vec2(0.032, -0.032)));
      eyeCol = mix(eyeCol, vec3(1.0), clamp(shine1 + shine2, 0.0, 1.0));

      // Estrellita dorada cuando esta emocionado o bailando
      float starMood = clamp(isExcited + uDance * 0.85, 0.0, 1.0);
      if (starMood > 0.05) {
        float star = 1.0 - smoothstep(0.006, 0.020, min(abs(gaze.x), abs(gaze.y)) + rGaze * 0.30);
        eyeCol = mix(eyeCol, vec3(1.0, 0.94, 0.42), clamp(star, 0.0, 1.0) * 0.92 * starMood);
      }
      baseCol = eyeCol;
      spec = pow(max(dot(n, hVec), 0.0), 76.0) * 0.78;
    } else if (mat < 3.5) {
      // Almohadillas rosadas tiernas de las patitas
      baseCol = vec3(1.0, 0.62, 0.76);
      spec = 0.16;
    } else if (mat < 4.5) {
      // Panuelo Synodos vino vibrante con borde rosado
      baseCol = vec3(0.44, 0.10, 0.22);
      float trim = smoothstep(0.085, 0.12, abs(q.y + 0.22) + abs(q.x) * 0.55);
      baseCol = mix(baseCol, vec3(0.98, 0.54, 0.66), trim * 0.52);
      spec = 0.16;
    } else if (mat < 5.5) {
      // Alitas pastel rosa-algodon y lila brillante con reflejo nacarado
      float wGrad = clamp((q.y + 0.32) * 2.2, 0.0, 1.0);
      baseCol = mix(vec3(0.52, 0.62, 1.0), vec3(1.0, 0.58, 0.86), wGrad);
      baseCol += vec3(0.25, 0.35, 0.45) * fresnel * 0.45;
      spec = 0.38;
    } else if (mat < 6.5) {
      // Pompones amarillos calidos de las antenas
      baseCol = mix(vec3(1.0, 0.82, 0.28), vec3(1.0, 0.98, 0.82), 1.0 - fresnel);
    } else if (mat < 7.5) {
      // Naricita boton 3D azul-petroleo brillante
      baseCol = vec3(0.05, 0.36, 0.50);
      spec = pow(max(dot(n, hVec), 0.0), 48.0) * 0.65;
    } else if (mat < 8.5) {
      // Escudo blanco con huellita/corazon vino y aro dorado sutil en el panuelo
      vec2 mUv = q.xy - vec2(0.0, -0.205);
      float rM = length(mUv);
      vec3 medalBase = mix(vec3(1.0, 0.96, 0.98), vec3(0.98, 0.82, 0.42), smoothstep(0.034, 0.044, rM));
      float centerDot = 1.0 - smoothstep(0.013, 0.020, length(mUv - vec2(0.0, -0.003)));
      float toe1 = 1.0 - smoothstep(0.004, 0.008, length(mUv - vec2(-0.011, 0.012)));
      float toe2 = 1.0 - smoothstep(0.004, 0.008, length(mUv - vec2(0.0, 0.016)));
      float toe3 = 1.0 - smoothstep(0.004, 0.008, length(mUv - vec2(0.011, 0.012)));
      float paw = clamp(centerDot + toe1 + toe2 + toe3, 0.0, 1.0);
      baseCol = mix(medalBase, vec3(0.55, 0.11, 0.25), paw);
      spec = 0.34;
    } else {
      // Cejas y pestañas curvas tiernas
      baseCol = vec3(0.05, 0.26, 0.40);
      spec = 0.08;
    }

    // Sombreado colorido Pixar + Oclusion Ambiental Turquesa (NUNCA gris/negro!)
    if (mat > 5.5 && mat < 6.5) {
      col = baseCol;
    } else if (mat > 1.5 && mat < 2.5) {
      col = baseCol * (0.91 + 0.13 * softBand) + vec3(1.0) * spec;
    } else {
      vec3 aoTint = mix(vec3(0.52, 0.78, 0.98), vec3(1.0), ao);
      vec3 colorfulShadow = baseCol * vec3(0.52, 0.74, 0.96);
      vec3 lit = mix(colorfulShadow, baseCol * 1.06, softBand) * aoTint;
      // Luz de borde aterciopelada (rim light celeste/rosada estilo peluche Pixar)
      vec3 rimTint = mix(vec3(0.48, 0.94, 1.0), vec3(1.0, 0.65, 0.88), clamp(isLove + uDance * 0.4, 0.0, 1.0));
      lit += rimTint * fresnel * 0.38;
      // Brillo calido suave de las antenas sobre la coronilla
      lit += vec3(1.0, 0.90, 0.45) * clamp((hp.y - 0.12) * 1.4, 0.0, 1.0) * max(n.y, 0.0) * 0.18;
      lit += vec3(1.0) * spec;
      col = lit;
    }
  } else {
    // Sombra suave redondita flotando debajo (acompaña el baile y el salto!)
    float jScale = 1.0 - sin(uJump * 3.14159) * 0.42;
    float xShift = uDance * sin(uTime * 6.8) * 0.06;
    float sh = exp(-length((uv - vec2(xShift, -0.41)) * vec2(2.6, 8.5)) * 2.8) * jScale;
    col = mix(col, vec3(0.02, 0.07, 0.14), sh * 0.56);
  }

  // Resplandor magico suave de los pompones de las antenas (pulsa un poquito mas al hablar!)
  float pulse = 0.92 + 0.14 * sin(uTime * 4.2) + uTalkOpen * 0.14;
  float halo = (0.015 / (minBulb * minBulb + 0.014)) * 0.22 * pulse;
  col += vec3(1.0, 0.88, 0.40) * clamp(halo, 0.0, 0.74);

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
  carinoso: 5.0,
  hablar: 6.0,
  bailar: 7.0
};

export function Argos3D({
  altura = 440,
  compacto = false,
  moodExterno = null,
  hablando = false,
  onMoodChange = null
}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const fraseIdxRef = useRef(0);
  const hablandoPropRef = useRef(hablando);
  hablandoPropRef.current = hablando;

  const [webglOk, setWebglOk] = useState(true);
  const [gestoActivo, setGestoActivo] = useState('feliz');
  const [burbujaGesto, setBurbujaGesto] = useState(null);
  const [etiquetaEstado, setEtiquetaEstado] = useState(
    'Pasa el cursor sobre ARGOS • Hazlo hablar o bailar • Arrastra 360°'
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
    saccadeX: 0,
    saccadeY: 0,
    nextSaccadeAt: 1.2,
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
    // Pesos continuos interpolados para transiciones ultra suaves sin saltos
    wExcited: 0,
    wCurious: 0,
    wSleep: 0,
    wLove: 0,
    wDance: 0,
    // Estado de habla / movimiento de boca
    talkUntil: 0,
    talkOpen: 0,
    talkRound: 0,
    talkActive: 0,
    lastInteraction: Date.now()
  });

  const mostrarBurbuja = useCallback((icono, texto, duracionHablaMs = 1500) => {
    setBurbujaGesto({ id: Date.now(), icono, texto });
    if (duracionHablaMs > 0) {
      animRef.current.talkUntil = Math.max(animRef.current.talkUntil, Date.now() + duracionHablaMs);
    }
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

      if (id === 'hablar') {
        const frase = FRASES_ARGOS[fraseIdxRef.current % FRASES_ARGOS.length];
        fraseIdxRef.current += 1;
        st.mood = 6.0;
        st.targetWave = 0.55;
        st.targetTilt = 0.25;
        st.talkUntil = Date.now() + 3800;
        mostrarBurbuja('💬', frase, 3800);
        setEtiquetaEstado('ARGOS está conversando contigo en vivo 💬');
        if (onMoodChange) onMoodChange('feliz');
        return;
      }

      if (id === 'bailar') {
        st.mood = 7.0;
        st.targetWave = 0.8;
        st.targetTilt = 0;
        st.talkUntil = Date.now() + 2600;
        mostrarBurbuja('🎵', '¡A bailar pura vida!', 2600);
        setEtiquetaEstado('¡ARGOS baila y canta con ritmo tropical! 🎵');
        if (onMoodChange) onMoodChange('emocionado');
        return;
      }

      if (id === 'dormilon') {
        st.mood = 4.0;
        st.targetWave = 0;
        st.targetTilt = 0;
        st.talkUntil = 0;
        mostrarBurbuja('💤', 'Descansando...', 0);
        setEtiquetaEstado('ARGOS está durmiendo zZz • Pasa el cursor para despertarlo');
        if (onMoodChange) onMoodChange('dormilon');
        return;
      }

      if (id === 'carinoso') {
        st.mood = 5.0;
        st.targetWave = 0.35;
        st.targetTilt = 0.45;
        mostrarBurbuja('💖', '¡Qué rico cariño!', 1400);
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
        mostrarBurbuja('🌀', '¡Vuelta 360°!', 1500);
        setEtiquetaEstado('¡Salto elástico 360° de ARGOS!');
        if (onMoodChange) onMoodChange('emocionado');
        return;
      }

      if (id === 'saludar') {
        st.mood = 1.0;
        st.targetWave = 1;
        st.targetTilt = -0.35;
        mostrarBurbuja('👋', '¡Hola, pura vida!', 1700);
        setEtiquetaEstado('¡Hola! ARGOS te saluda y te habla 👋');
        if (onMoodChange) onMoodChange('feliz');
        return;
      }

      if (id === 'curioso') {
        st.mood = 3.0;
        st.targetTilt = 1.0;
        st.targetWave = 0;
        mostrarBurbuja('🤔', '¿Qué es eso?', 1200);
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
        mostrarBurbuja('✨', '¡Vamos de paseo!', 1800);
        setEtiquetaEstado('¡ARGOS brinca y celebra de emoción! ✨');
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
    st.targetTilt = moodExterno === 'curioso' || moodExterno === 'pensativo' ? 1.0 : 0;
    st.targetWave = moodExterno === 'emocionado' ? 1 : 0;
    if (moodExterno === 'emocionado' || moodExterno === 'feliz') {
      st.talkUntil = Math.max(st.talkUntil, Date.now() + 1400);
    }
    impulsarSquash(0.7);
    setGestoActivo(moodExterno);
  }, [moodExterno]);

  useEffect(() => {
    if (hablando) {
      const st = animRef.current;
      st.lastInteraction = Date.now();
      if (Math.abs(st.mood - 4.0) < 0.4) {
        st.mood = 0.0;
      }
      setGestoActivo('hablar');
      setEtiquetaEstado('ARGOS está hablando contigo en tiempo real 💬');
    }
  }, [hablando]);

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
      uWeights: gl.getUniformLocation(prog, 'uWeights'),
      uDance: gl.getUniformLocation(prog, 'uDance'),
      uTalkOpen: gl.getUniformLocation(prog, 'uTalkOpen'),
      uTalkRound: gl.getUniformLocation(prog, 'uTalkRound'),
      uTalkActive: gl.getUniformLocation(prog, 'uTalkActive'),
      uBlink: gl.getUniformLocation(prog, 'uBlink'),
      uSquash: gl.getUniformLocation(prog, 'uSquash')
    };

    // Saludo hablado breve de bienvenida al aparecer
    animRef.current.talkUntil = Date.now() + 1800;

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
      const nowMs = Date.now();

      const isSpeakingNow = hablandoPropRef.current || nowMs < st.talkUntil;

      if (
        !isSpeakingNow &&
        st.targetHover < 0.1 &&
        Math.abs(st.mood - 4.0) > 0.4 &&
        Math.abs(st.mood - 7.0) > 0.4 &&
        nowMs - st.lastInteraction > 16000
      ) {
        st.mood = 4.0;
      }

      // Micro-sacadas naturales de la mirada cuando está en reposo (da vida tipo película Pixar)
      if (elapsed > st.nextSaccadeAt) {
        st.nextSaccadeAt = elapsed + 1.4 + Math.random() * 2.2;
        if (st.targetHover < 0.1) {
          st.saccadeX = (Math.random() - 0.5) * 0.45;
          st.saccadeY = (Math.random() - 0.5) * 0.25;
        } else {
          st.saccadeX = 0;
          st.saccadeY = 0;
        }
      }

      const ease = 1 - Math.exp(-8.5 * dt);
      const moodEase = 1 - Math.exp(-7.2 * dt);
      const mouthEase = 1 - Math.exp(-22.0 * dt);

      const idleOrbit = st.targetHover < 0.1 ? Math.sin(elapsed * 0.7) * 0.20 : 0;
      st.yaw += (st.targetYaw + st.dragYaw + idleOrbit - st.yaw) * ease;
      st.pitch += (st.targetPitch - st.pitch) * ease;
      st.hover += (st.targetHover - st.hover) * ease;
      st.wave += (st.targetWave - st.wave) * ease;
      st.tilt += (st.targetTilt - st.tilt) * ease;

      // Interpolación continua de estados emocionales (0 saltos bruscos)
      const tgtExcited = Math.abs(st.mood - 2.0) < 0.4 ? 1 : 0;
      const tgtCurious = Math.abs(st.mood - 3.0) < 0.4 ? 1 : 0;
      const tgtSleep = !isSpeakingNow && Math.abs(st.mood - 4.0) < 0.4 ? 1 : 0;
      const tgtLove = Math.abs(st.mood - 5.0) < 0.4 ? 1 : 0;
      const tgtDance = Math.abs(st.mood - 7.0) < 0.4 ? 1 : 0;

      st.wExcited += (tgtExcited - st.wExcited) * moodEase;
      st.wCurious += (tgtCurious - st.wCurious) * moodEase;
      st.wSleep += (tgtSleep - st.wSleep) * moodEase;
      st.wLove += (tgtLove - st.wLove) * moodEase;
      st.wDance += (tgtDance - st.wDance) * moodEase;

      // Articulación realista-cartoon de la boca por sílabas y pausas breves entre palabras
      let targetTalkOpen = 0;
      let targetTalkRound = 0;
      const targetTalkActive = isSpeakingNow ? 1 : 0;

      if (isSpeakingNow) {
        // Envolvente de frase con pequeñas pausas naturales entre palabras
        const wordGate = Math.max(0, Math.sin(elapsed * 3.1) * 0.85 + 0.45);
        const syl1 = Math.sin(elapsed * 14.5);
        const syl2 = Math.cos(elapsed * 9.3);
        const rawSyl = Math.max(0, 0.52 + 0.36 * syl1 + 0.28 * syl2) * Math.min(1, wordGate);
        targetTalkOpen = Math.min(1, Math.max(0.06, rawSyl));
        targetTalkRound = 0.5 + 0.5 * Math.sin(elapsed * 6.4 + 0.8);
      } else if (st.wDance > 0.25) {
        // Al bailar tararea alegremente al ritmo
        targetTalkOpen = (0.35 + 0.45 * Math.abs(Math.sin(elapsed * 6.8))) * st.wDance;
        targetTalkRound = (0.35 + 0.35 * Math.cos(elapsed * 3.4)) * st.wDance;
      }

      st.talkOpen += (targetTalkOpen - st.talkOpen) * mouthEase;
      st.talkRound += (targetTalkRound - st.talkRound) * (1 - Math.exp(-14.0 * dt));
      st.talkActive += (targetTalkActive - st.talkActive) * ease;

      // Resorte elástico Squash & Stretch (rebote juguetón tipo Pixar)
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

      // Parpadeo orgánico con doble parpadeo ocasional cada 2 ciclos
      const blinkPeriod = elapsed % 6.8;
      let blink = 0;
      if (blinkPeriod > 3.22 && blinkPeriod < 3.38) {
        blink = Math.sin(((blinkPeriod - 3.22) / 0.16) * Math.PI);
      } else if (blinkPeriod > 6.32 && blinkPeriod < 6.46) {
        blink = Math.sin(((blinkPeriod - 6.32) / 0.14) * Math.PI);
      } else if (blinkPeriod > 6.54 && blinkPeriod < 6.68) {
        blink = Math.sin(((blinkPeriod - 6.54) / 0.14) * Math.PI);
      }

      const spinAngle = st.spinning ? (1 - Math.pow(1 - st.spinProgress, 3)) * Math.PI * 2 : 0;
      const gazeFinalX = st.targetHover > 0.1 ? st.gazeX : st.saccadeX;
      const gazeFinalY = st.targetHover > 0.1 ? st.gazeY : st.saccadeY;

      gl.uniform2f(locs.uRes, canvas.width, canvas.height);
      gl.uniform1f(locs.uTime, elapsed);
      gl.uniform2f(locs.uLook, st.yaw, st.pitch);
      gl.uniform2f(locs.uGaze, gazeFinalX, gazeFinalY);
      gl.uniform1f(locs.uHover, st.hover);
      gl.uniform1f(locs.uWave, st.wave);
      gl.uniform1f(locs.uJump, st.jumpProgress);
      gl.uniform1f(locs.uSpin, spinAngle);
      gl.uniform1f(locs.uTilt, st.tilt);
      gl.uniform4f(locs.uWeights, st.wExcited, st.wCurious, st.wSleep, st.wLove);
      gl.uniform1f(locs.uDance, st.wDance);
      gl.uniform1f(locs.uTalkOpen, st.talkOpen);
      gl.uniform1f(locs.uTalkRound, st.talkRound);
      gl.uniform1f(locs.uTalkActive, st.talkActive);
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
    } else if (Math.abs(st.mood - 7.0) > 0.4 && Math.abs(st.mood - 6.0) > 0.4) {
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

    // Si está hablando activamente desde el botón Hablar o Bailar, mantenemos ese gesto mientras te sigue con la mirada
    if (
      !st.spinning &&
      !st.jumping &&
      Math.abs(st.mood - 7.0) > 0.4 &&
      !(Math.abs(st.mood - 6.0) < 0.4 && Date.now() < st.talkUntil)
    ) {
      if (ny < -0.35 && Math.abs(nx) < 0.32) {
        st.mood = 5.0;
        st.targetTilt = nx * 0.55;
        st.targetWave = 0.35;
        if (gestoActivo !== 'carinoso') {
          setGestoActivo('carinoso');
          impulsarSquash(0.55);
          mostrarBurbuja('💖', '¡Mimos!', 1100);
        }
      } else if (ny < -0.18 && Math.abs(nx) >= 0.32) {
        st.mood = 3.0;
        st.targetTilt = nx >= 0 ? 1.0 : -1.0;
        st.targetWave = 0.15;
        if (gestoActivo !== 'curioso') {
          setGestoActivo('curioso');
          impulsarSquash(0.5);
          mostrarBurbuja('🤔', '¿Mmm?', 900);
        }
      } else if (Math.abs(nx) > 0.36) {
        st.mood = 1.0;
        st.targetWave = 1;
        st.targetTilt = -nx * 0.4;
        if (gestoActivo !== 'saludar') {
          setGestoActivo('saludar');
          impulsarSquash(0.5);
          mostrarBurbuja('👋', '¡Hola!', 1100);
        }
      } else {
        st.mood = 2.0;
        st.targetWave = 1;
        st.targetTilt = 0;
        if (gestoActivo !== 'emocionado') {
          setGestoActivo('emocionado');
          impulsarSquash(0.65);
          mostrarBurbuja('✨', '¡Qué alegría!', 1200);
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
    if (Date.now() >= st.talkUntil) {
      setBurbujaGesto(null);
    }
    if (Math.abs(st.mood - 4.0) > 0.4 && Math.abs(st.mood - 7.0) > 0.4) {
      st.mood = 0.0;
      setGestoActivo('feliz');
    }
    setEtiquetaEstado('Pasa el cursor sobre ARGOS • Hazlo hablar o bailar • Arrastra 360°');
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
          if (moved < 6) activarGesto('hablar', true);
        }}
        role="img"
        aria-label="Modelo 3D estilo animado Pixar de ARGOS con movimiento de boca y gestos interactivos. Pasa el cursor encima, haz clic para que hable o arrástralo en 360 grados."
        className="relative w-full overflow-hidden rounded-3xl border border-cyan-300/35 bg-[#082238] shadow-[0_24px_60px_-20px_rgba(56,189,248,0.45)] cursor-grab active:cursor-grabbing select-none"
        style={{ height: compacto ? 360 : altura }}
      >
        {webglOk ? (
          <canvas ref={canvasRef} className="w-full h-full block" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#082238]">
            <ArgosAvatar
              mood={
                gestoActivo === 'saludar' ||
                gestoActivo === 'carinoso' ||
                gestoActivo === 'hablar' ||
                gestoActivo === 'bailar'
                  ? 'feliz'
                  : gestoActivo
              }
              size={220}
              conFondo={false}
            />
          </div>
        )}

        {/* Badge superior izquierdo */}
        <div
          className="absolute top-3.5 left-3.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/35 backdrop-blur-md border border-cyan-200/30 text-[11px] font-bold pointer-events-none"
          style={{ color: '#ECFEFF' }}
        >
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
          className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-black/35 hover:bg-cyan-400/30 backdrop-blur-md border border-white/15 text-[11px] font-semibold transition-colors cursor-pointer"
          style={{ color: '#ECFEFF' }}
        >
          Centrar vista
        </button>

        {/* Burbuja de reacción / diálogo */}
        {burbujaGesto && (
          <div
            key={burbujaGesto.id}
            className="absolute top-14 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cyan-300/25 backdrop-blur-md border border-cyan-200/45 text-xs font-bold shadow-lg pointer-events-none animate-bounce max-w-[90%] text-center"
            style={{ color: '#FFFFFF' }}
          >
            <span className="shrink-0">{burbujaGesto.icono}</span>
            <span className="truncate">{burbujaGesto.texto}</span>
          </div>
        )}

        {/* Guía inferior */}
        <div
          className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 text-[11px] font-medium pointer-events-none whitespace-nowrap max-w-[92%] truncate"
          style={{ color: '#ECFEFF' }}
        >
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
              style={{ color: activo ? '#051824' : '#CFFAFE' }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activo
                  ? 'bg-cyan-400 border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.5)] scale-105'
                  : 'bg-[#0C2D48]/85 border-cyan-300/25 hover:bg-[#134066]'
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
