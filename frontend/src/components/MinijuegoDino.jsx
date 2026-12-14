import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Play, RotateCcw, Volume2, VolumeX, Trophy, Pause, ArrowUp, ArrowDown, Award, Lock } from 'lucide-react';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';
import { useSesion } from '../hooks/useSesion';
import {
  evaluarLogrosEnVivo,
  registrarFinPartidaLogros,
  obtenerResumenLogros
} from '../shared/services/dino-achievements';

const HIGHSCORE_KEY = 'gotox_dino_highscore_v1';

// Sprites en mapas de bits (pixel-art estilo Chrome Dino)
const SPRITE_DINO_IDLE = [
  '........1111111.',
  '.......110111111',
  '.......111111111',
  '.......111110000',
  '.......11111110.',
  '......111110000.',
  '1....11111111...',
  '11..11111101....',
  '1111111111......',
  '.111111111......',
  '..1111111.......',
  '...11111........',
  '...11.11........',
  '...1...1........'
];

const SPRITE_DINO_RUN_1 = [
  '........1111111.',
  '.......110111111',
  '.......111111111',
  '.......111110000',
  '.......11111110.',
  '......111110000.',
  '1....11111111...',
  '11..11111101....',
  '1111111111......',
  '.111111111......',
  '..1111111.......',
  '...11111........',
  '...11..11.......',
  '...1............'
];

const SPRITE_DINO_RUN_2 = [
  '........1111111.',
  '.......110111111',
  '.......111111111',
  '.......111110000',
  '.......11111110.',
  '......111110000.',
  '1....11111111...',
  '11..11111101....',
  '1111111111......',
  '.111111111......',
  '..1111111.......',
  '...11111........',
  '....11.1........',
  '.......11.......'
];

const SPRITE_DINO_DUCK_1 = [
  '................',
  '................',
  '................',
  '................',
  '1.......1111111.',
  '11.....110111111',
  '1111111111111111',
  '.111111111110000',
  '..1111111111110.',
  '...111111101....',
  '....11111.......',
  '....11..11......',
  '....1...........'
];

const SPRITE_DINO_DUCK_2 = [
  '................',
  '................',
  '................',
  '................',
  '1.......1111111.',
  '11.....110111111',
  '1111111111111111',
  '.111111111110000',
  '..1111111111110.',
  '...111111101....',
  '....11111.......',
  '.....11.1.......',
  '........11......'
];

const SPRITE_DOG_RUN_1 = [
  '.........11.....',
  '........111111..',
  '........1101111.',
  '1......111111111',
  '11....111111100.',
  '.11111111111....',
  '..1111111111....',
  '..111111111.....',
  '..11....11......',
  '.11......11.....'
];

const SPRITE_DOG_RUN_2 = [
  '.........11.....',
  '........111111..',
  '........1101111.',
  '.1.....111111111',
  '11....111111100.',
  '.11111111111....',
  '..1111111111....',
  '..111111111.....',
  '...11..11.......',
  '....11.11.......'
];

const SPRITE_DOG_DUCK = [
  '................',
  '................',
  '..........11....',
  '1........111111.',
  '1111111111101111',
  '.111111111111100',
  '..11.11..11.11..'
];

// Sprites multicolor de ARGOS (1=cian, 2=antena dorada, 3=ala violeta/rosa, 4=pañuelo vino, 5=ojo oscuro, 6=brillo blanco, 7=cola neón)
const SPRITE_ARGOS_RUN_1 = [
  '......22....22..',
  '.......1....1...',
  '......11111111..',
  '.....1165116511.',
  '...331155115511.',
  '..333.11111111..',
  '77.33..444444...',
  '777...11144111..',
  '.777..1111111...',
  '......11...11...',
  '......11....11..'
];

const SPRITE_ARGOS_RUN_2 = [
  '......22....22..',
  '.......1....1...',
  '......11111111..',
  '.....1165116511.',
  '....31155115511.',
  '...33311111111..',
  '77..33.444444...',
  '777...11144111..',
  '.777..1111111...',
  '.......11.11....',
  '........11.11...'
];

const SPRITE_ARGOS_DUCK = [
  '................',
  '........22...22.',
  '....333..1...1..',
  '77.3333.11111111',
  '777.33.116511651',
  '.777111144444111',
  '....11.11..11.11'
];

const PALETA_ARGOS = {
  '1': '#22D3EE',
  '2': '#FACC15',
  '3': '#E879F9',
  '4': '#881337',
  '5': '#0F172A',
  '6': '#FFFFFF',
  '7': '#38BDF8'
};

function drawArgosSprite(ctx, map, x, y, scale, outlineColor) {
  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let row = 0; row < map.length; row++) {
      const line = map[row];
      for (let col = 0; col < line.length; col++) {
        if (PALETA_ARGOS[line[col]]) {
          ctx.fillRect(
            Math.round(x + col * scale) - 1,
            Math.round(y + row * scale) - 1,
            scale + 2,
            scale + 2
          );
        }
      }
    }
  }
  for (let row = 0; row < map.length; row++) {
    const line = map[row];
    for (let col = 0; col < line.length; col++) {
      const color = PALETA_ARGOS[line[col]];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x + col * scale), Math.round(y + row * scale), scale, scale);
      }
    }
  }
}

const SPRITE_PTERO_1 = [
  '....11..........',
  '...1111.........',
  '..110111...11...',
  '11111111111111..',
  '....111111111111',
  '......111111....',
  '.......11.......'
];

const SPRITE_PTERO_2 = [
  '................',
  '..110111........',
  '1111111111111...',
  '....111111111111',
  '.....1111111....',
  '......1111......',
  '.......11.......'
];

function drawPixelMap(ctx, map, x, y, scale, primaryColor, eyeBgColor, outlineColor) {
  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let row = 0; row < map.length; row++) {
      const line = map[row];
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch === '1' || ch === '0') {
          ctx.fillRect(
            Math.round(x + col * scale) - 1,
            Math.round(y + row * scale) - 1,
            scale + 2,
            scale + 2
          );
        }
      }
    }
  }
  for (let row = 0; row < map.length; row++) {
    const line = map[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '1') {
        ctx.fillStyle = primaryColor;
        ctx.fillRect(Math.round(x + col * scale), Math.round(y + row * scale), scale, scale);
      } else if (ch === '0') {
        ctx.fillStyle = eyeBgColor;
        ctx.fillRect(Math.round(x + col * scale), Math.round(y + row * scale), scale, scale);
      }
    }
  }
}

function drawCactus(ctx, x, groundY, variant, color, outlineColor = '#EF4444') {
  if (variant === 'small') {
    // Contorno rojo de peligro
    ctx.fillStyle = outlineColor;
    ctx.fillRect(x + 5, groundY - 31, 8, 31);
    ctx.fillRect(x - 1, groundY - 23, 6, 12);
    ctx.fillRect(x - 1, groundY - 15, 8, 6);
    ctx.fillRect(x + 13, groundY - 26, 6, 13);
    ctx.fillRect(x + 11, groundY - 17, 8, 6);
    // Cuerpo del cactus
    ctx.fillStyle = color;
    ctx.fillRect(x + 6, groundY - 30, 6, 30);
    ctx.fillRect(x + 7, groundY - 31, 4, 1);
    ctx.fillRect(x, groundY - 22, 4, 10);
    ctx.fillRect(x, groundY - 14, 6, 4);
    ctx.fillRect(x + 14, groundY - 25, 4, 11);
    ctx.fillRect(x + 12, groundY - 16, 6, 4);
    // Espinas y relieve pixel-art
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(x + 7, groundY - 28, 2, 24);
    ctx.fillRect(x + 1, groundY - 21, 1, 7);
    ctx.fillRect(x + 15, groundY - 24, 1, 8);
  } else if (variant === 'tall') {
    // Contorno rojo de peligro
    ctx.fillStyle = outlineColor;
    ctx.fillRect(x + 7, groundY - 45, 10, 45);
    ctx.fillRect(x - 1, groundY - 33, 7, 16);
    ctx.fillRect(x - 1, groundY - 21, 10, 7);
    ctx.fillRect(x + 18, groundY - 37, 7, 17);
    ctx.fillRect(x + 15, groundY - 24, 10, 7);
    // Cuerpo del cactus
    ctx.fillStyle = color;
    ctx.fillRect(x + 8, groundY - 44, 8, 44);
    ctx.fillRect(x + 9, groundY - 45, 6, 1);
    ctx.fillRect(x, groundY - 32, 5, 14);
    ctx.fillRect(x, groundY - 20, 8, 5);
    ctx.fillRect(x + 19, groundY - 36, 5, 15);
    ctx.fillRect(x + 16, groundY - 23, 8, 5);
    // Espinas y relieve pixel-art
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(x + 10, groundY - 42, 2, 38);
    ctx.fillRect(x + 1, groundY - 30, 2, 10);
    ctx.fillRect(x + 20, groundY - 34, 2, 11);
  } else if (variant === 'double') {
    drawCactus(ctx, x, groundY, 'small', color, outlineColor);
    drawCactus(ctx, x + 20, groundY, 'tall', color, outlineColor);
  } else {
    drawCactus(ctx, x, groundY, 'small', color, outlineColor);
    drawCactus(ctx, x + 18, groundY, 'tall', color, outlineColor);
    drawCactus(ctx, x + 40, groundY, 'small', color, outlineColor);
  }
}

const DIFFICULTY_PRESETS = {
  normal: {
    id: 'normal',
    label: 'Normal',
    badge: 'x1',
    desc: 'Curva suave, ideal para disfrutar',
    baseSpeed: 4.9,
    maxSpeed: 9.2,
    rampScale: 950,
    bossInterval: 340,
    bossHpBonus: 0,
    mult: 1,
    baseGapPx: 375,
    speedGapScale: 42,
    pteroOscProb: 0.14
  },
  veterano: {
    id: 'veterano',
    label: '🔥 Veterano',
    badge: 'x1.5',
    desc: 'Reto equilibrado y progresivo',
    baseSpeed: 5.5,
    maxSpeed: 10.6,
    rampScale: 820,
    bossInterval: 290,
    bossHpBonus: 1,
    mult: 1.5,
    baseGapPx: 355,
    speedGapScale: 38,
    pteroOscProb: 0.32
  },
  pesadilla: {
    id: 'pesadilla',
    label: '💀 Pesadilla',
    badge: 'x2.5',
    desc: 'Velocidad brutal, ráfagas dobles y jefes implacables',
    baseSpeed: 7.5,
    maxSpeed: 16.0,
    rampScale: 460,
    bossInterval: 185,
    bossHpBonus: 4,
    mult: 2.5,
    baseGapPx: 280,
    speedGapScale: 24,
    pteroOscProb: 0.82
  }
};

const HAT_CATALOG = [
  { id: 'ninguno', label: 'Sin sombrero', free: true },
  { id: 'gorra', label: '🧢 Gorra Urbana', free: true },
  { id: 'corona', label: '👑 Corona Real' },
  { id: 'halo', label: '😇 Halo Celestial' },
  { id: 'vikingo', label: '⚔️ Casco Valquiria' },
  { id: 'mago', label: '🧙 Mago Arcano' },
  { id: 'lentes', label: '🕶️ Visor Cyber' },
  { id: 'copa', label: '🎩 Gala Imperial' }
];

const COSTUME_CATALOG = [
  { id: 'clasico', label: 'Clásico', free: true },
  { id: 'super', label: '🦸 Capa Heroica', free: true },
  { id: 'cyber', label: '⚡ Cyber-Neón', rewardCode: 'costume_cyber', cost: 30 },
  { id: 'fuego', label: '🔥 Manto Volcánico', rewardCode: 'costume_fuego', cost: 40 },
  { id: 'ninja', label: '🥷 Sombra Ninja', rewardCode: 'costume_ninja', cost: 60 },
  { id: 'dorado', label: '✨ Armadura Solar', rewardCode: 'costume_dorado', cost: 100 },
  { id: 'hielo', label: '❄️ Aliento Glacial', rewardCode: 'costume_hielo', cost: 50 },
  { id: 'galaxia', label: '🌌 Capa Galáctica', rewardCode: 'costume_galaxia', cost: 70 },
  { id: 'arcoiris', label: '🌈 Arcoíris Tico', rewardCode: 'costume_arcoiris', cost: 80 },
  { id: 'sakura', label: '🌸 Samurái Sakura', rewardCode: 'costume_sakura', cost: 120 }
];

const BOSS_CATALOG = [
  { kind: 'nube', name: '⛈️ AGUACERO TICO', baseHp: 3, baseAttack: 86, floating: true, proj: 'orb_lightning' },
  { kind: 'presa', name: '🚗 PRESA DE LA 27', baseHp: 4, baseAttack: 80, floating: false, proj: 'traffic_cone' },
  { kind: 'croc', name: '🐊 LAGARTO DEL TÁRCOLES', baseHp: 4, baseAttack: 78, floating: false, proj: 'croc_fang' },
  { kind: 'volcan', name: '🌋 COLOSO DEL IRAZÚ', baseHp: 5, baseAttack: 76, floating: false, proj: 'magma_rock' },
  { kind: 'vampiro', name: '🦇 MURCIÉLAGO ESPECTRAL', baseHp: 5, baseAttack: 73, floating: true, proj: 'sonic_wave' },
  { kind: 'mecha', name: '🤖 MECHA-TICO MK-IV', baseHp: 6, baseAttack: 71, floating: false, proj: 'plasma_saw' },
  { kind: 'dron', name: '🛸 MEGADRON NEÓN', baseHp: 6, baseAttack: 68, floating: true, proj: 'laser_drone' },
  { kind: 'dragon', name: '🐉 HIDRA CIBERNÉTICA', baseHp: 7, baseAttack: 65, floating: true, proj: 'void_fire' },
  { kind: 'tucan', name: '🦜 TUCÁN SÓNICO DEL POÁS', baseHp: 7, baseAttack: 63, floating: true, proj: 'sonic_wave' },
  { kind: 'kraken', name: '🐙 KRAKEN DEL PACÍFICO', baseHp: 8, baseAttack: 61, floating: false, proj: 'orb_lightning' },
  { kind: 'jaguar', name: '🐆 JAGUAR DE CORCOVADO', baseHp: 8, baseAttack: 59, floating: false, proj: 'plasma_saw' },
  { kind: 'titan', name: '👑 TITÁN OMEGA SYNODOS', baseHp: 10, baseAttack: 56, floating: true, proj: 'void_fire' }
];

function getCharacterAnchors(personaje, d, groundY, isDuck) {
  const bob = !d.jumping && !isDuck && d.animFrame === 1 ? 1 : 0;
  const x = Math.round(d.x);
  const dy = Math.round(d.y) + bob;

  if (personaje === 'perrito') {
    if (isDuck) {
      return {
        headX: x + 36,
        craniumY: groundY - 12 + dy,
        eyesY: groundY - 9 + dy,
        neckBackX: x + 24,
        neckFrontX: x + 39,
        neckY: groundY - 9 + dy,
        bodyX: x + 28,
        bodyY: groundY - 10 + dy
      };
    }
    return {
      headX: x + 33,
      craniumY: groundY - 27 + dy,
      eyesY: groundY - 24 + dy,
      neckBackX: x + 21,
      neckFrontX: x + 36,
      neckY: groundY - 15 + dy,
      bodyX: x + 27,
      bodyY: groundY - 15 + dy
    };
  }

  if (personaje === 'dino') {
    if (isDuck) {
      return {
        headX: x + 34,
        craniumY: groundY - 27 + dy,
        eyesY: groundY - 24 + dy,
        neckBackX: x + 21,
        neckFrontX: x + 35,
        neckY: groundY - 21 + dy,
        bodyX: x + 26,
        bodyY: groundY - 18 + dy
      };
    }
    return {
      headX: x + 34,
      craniumY: groundY - 42 + dy,
      eyesY: groundY - 39 + dy,
      neckBackX: x + 18,
      neckFrontX: x + 31,
      neckY: groundY - 24 + dy,
      bodyX: x + 25,
      bodyY: groundY - 21 + dy
    };
  }

  // Argos (cols cabeza: 6..13 => x+18..x+42, centro exacto x+30; cráneo fila 2 => groundY-27)
  if (isDuck) {
    return {
      headX: x + 36,
      craniumY: groundY - 12 + dy,
      eyesY: groundY - 9 + dy,
      neckBackX: x + 24,
      neckFrontX: x + 42,
      neckY: groundY - 6 + dy,
      bodyX: x + 30,
      bodyY: groundY - 11 + dy
    };
  }
  return {
    headX: x + 30,
    craniumY: groundY - 27 + dy,
    eyesY: groundY - 24 + dy,
    neckBackX: x + 21,
    neckFrontX: x + 39,
    neckY: groundY - 15 + dy,
    bodyX: x + 29,
    bodyY: groundY - 16 + dy
  };
}

function drawCosmeticCostumeBack(ctx, costume, anchor, distance, tVis) {
  if (!costume || costume === 'clasico') return;
  ctx.save();
  const sx = anchor.neckBackX;
  const sy = anchor.neckY;

  if (costume === 'super') {
    // Capa pixel-art escalonada pegada directamente a la espalda/cuello
    const flap = Math.round(Math.sin(distance * 0.35 + tVis * 8) * 2);
    ctx.fillStyle = '#9F1239';
    ctx.fillRect(sx - 6, sy, 9, 8);
    ctx.fillRect(sx - 13, sy + 2 + flap, 8, 9);
    ctx.fillRect(sx - 19, sy + 5 - flap, 7, 8);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(sx - 5, sy - 1, 8, 6);
    ctx.fillRect(sx - 12, sy + 1 + flap, 8, 7);
    ctx.fillRect(sx - 18, sy + 3 - flap, 7, 6);
  } else if (costume === 'cyber') {
    // Estela holográfica pixel-art pegada a la silueta trasera
    ctx.fillStyle = 'rgba(34, 211, 238, 0.34)';
    ctx.fillRect(sx - 6, anchor.craniumY + 3, 10, 20);
    ctx.fillStyle = 'rgba(232, 121, 249, 0.24)';
    ctx.fillRect(sx - 12, anchor.craniumY + 5, 7, 17);
    ctx.fillStyle = '#22D3EE';
    const pulseY = Math.round(sy + Math.sin(tVis * 12) * 3);
    ctx.fillRect(sx - 15, pulseY, 10, 2);
    ctx.fillRect(sx - 11, pulseY + 5, 8, 2);
  } else if (costume === 'fuego') {
    // Llamas pixel-art brotando directamente de la espalda
    for (let k = 0; k < 5; k++) {
      const fase = (tVis * 4 + k * 0.2) % 1;
      const fx = Math.round(sx + 2 - fase * 16);
      const fy = Math.round(sy + 4 - fase * 12 + Math.sin(tVis * 10 + k) * 2);
      const sz = fase < 0.5 ? 4 : 3;
      ctx.fillStyle = fase < 0.35 ? '#FEF08A' : fase < 0.7 ? '#F97316' : '#EF4444';
      ctx.fillRect(fx, fy, sz, sz);
    }
  } else if (costume === 'ninja') {
    // Sombra clon pegada + cintas pixel-art desde la nuca
    const wave = Math.round(Math.sin(tVis * 12) * 2);
    ctx.fillStyle = 'rgba(126, 34, 206, 0.28)';
    ctx.fillRect(sx - 6, anchor.craniumY + 2, 12, 20);
    ctx.fillStyle = '#9333EA';
    ctx.fillRect(anchor.headX - 16, anchor.craniumY + 2, 6, 3);
    ctx.fillRect(anchor.headX - 22, anchor.craniumY + 1 + wave, 7, 3);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(anchor.headX - 18, anchor.craniumY + 6 - wave, 8, 2);
  } else if (costume === 'dorado') {
    // Alas solares pixel-art pegadas al dorso
    const wingY = Math.round(sy - 3 + Math.sin(tVis * 7) * 1.5);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(sx - 7, wingY, 9, 8);
    ctx.fillRect(sx - 13, wingY - 2, 7, 6);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(sx - 6, wingY + 1, 7, 4);
    ctx.fillRect(sx - 12, wingY - 1, 5, 3);
  } else if (costume === 'galaxia') {
    // Capa galáctica ondulante con estrellas que titilan
    const flap = Math.round(Math.sin(distance * 0.3 + tVis * 7) * 2);
    ctx.fillStyle = '#312E81';
    ctx.fillRect(sx - 6, sy, 9, 8);
    ctx.fillRect(sx - 13, sy + 2 + flap, 8, 9);
    ctx.fillRect(sx - 20, sy + 5 - flap, 8, 8);
    ctx.fillStyle = '#6D28D9';
    ctx.fillRect(sx - 5, sy - 1, 8, 5);
    ctx.fillRect(sx - 12, sy + 1 + flap, 8, 6);
    ctx.fillRect(sx - 19, sy + 4 - flap, 7, 5);
    for (let k = 0; k < 5; k++) {
      const on = Math.floor(tVis * 6 + k * 1.3) % 2 === 0;
      ctx.fillStyle = on ? '#FEF08A' : '#A5B4FC';
      const stX = sx - 3 - k * 4;
      const stY = sy + 1 + ((k * 5) % 9) + (k % 2 ? flap : -flap);
      ctx.fillRect(stX, stY, on ? 2 : 1, on ? 2 : 1);
    }
  } else if (costume === 'hielo') {
    // Cristales de hielo y copos que se desprenden de la espalda
    for (let k = 0; k < 6; k++) {
      const fase = (tVis * 2.4 + k * 0.17) % 1;
      const fx = Math.round(sx + 2 - fase * 22);
      const fy = Math.round(sy - 8 + k * 3 + Math.sin(tVis * 8 + k) * 1.5 + fase * 5);
      ctx.fillStyle = fase < 0.45 ? '#FFFFFF' : fase < 0.75 ? '#BAE6FD' : '#7DD3FC';
      ctx.fillRect(fx, fy, 3, 3);
      if (fase < 0.45) {
        ctx.fillRect(fx + 1, fy - 2, 1, 7);
        ctx.fillRect(fx - 2, fy + 1, 7, 1);
      }
    }
    ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.fillRect(sx - 6, anchor.craniumY + 4, 9, 18);
  } else if (costume === 'arcoiris') {
    // Cinta arcoíris ondulante pegada a la espalda
    const bandas = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
    for (let i = 0; i < bandas.length; i++) {
      ctx.fillStyle = bandas[i];
      for (let seg = 0; seg < 5; seg++) {
        const wy = Math.round(Math.sin(tVis * 10 + seg * 0.9 + distance * 0.05) * 2);
        ctx.fillRect(sx - 3 - seg * 5, sy - 6 + i * 3 + wy, 5, 3);
      }
    }
  } else if (costume === 'sakura') {
    // Pétalos de cerezo flotando tras el samurái
    for (let k = 0; k < 7; k++) {
      const fase = (tVis * 1.6 + k * 0.15) % 1;
      const px = Math.round(sx + 6 - fase * 28);
      const py = Math.round(anchor.craniumY - 6 + fase * 34 + Math.sin(tVis * 6 + k * 2) * 3);
      ctx.fillStyle = k % 2 ? '#FBCFE8' : '#F472B6';
      ctx.fillRect(px, py, 3, 2);
      if (fase < 0.5) ctx.fillRect(px + 1, py - 1, 1, 1);
    }
  }
  ctx.restore();
}

function drawCosmeticCostumeFront(ctx, costume, anchor, tVis) {
  if (!costume || costume === 'clasico') return;
  ctx.save();
  const { headX, craniumY, neckBackX, neckFrontX, neckY, bodyX, bodyY } = anchor;
  const torsoW = Math.max(12, neckFrontX - neckBackX);

  if (costume === 'super') {
    // Cuello heroico y broche dorado pegado al pecho
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(neckFrontX - 7, neckY - 1, 5, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(neckFrontX - 6, neckY, 3, 2);
  } else if (costume === 'dorado') {
    // Peto y hombreras solares pegadas al torso + destellos cercanos
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 6);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(neckBackX + 2, neckY, torsoW - 4, 3);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(neckFrontX - 7, neckY, 3, 3);
    for (let i = 0; i < 2; i++) {
      const ang = tVis * 3.5 + i * Math.PI;
      const px = Math.round(bodyX + Math.cos(ang) * 17);
      const py = Math.round(bodyY + Math.sin(ang) * 11);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(px - 2, py, 5, 1);
      ctx.fillRect(px, py - 2, 1, 5);
    }
  } else if (costume === 'ninja') {
    // Cinta shinobi en la frente + placa metálica y fajín cruzado
    ctx.fillStyle = '#6B21A8';
    ctx.fillRect(headX - 12, craniumY + 1, 24, 3);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(headX - 2, craniumY + 1, 6, 3);
    ctx.fillStyle = '#581C87';
    ctx.fillRect(neckBackX, neckY, torsoW, 4);
  } else if (costume === 'cyber') {
    // Hombrera neón y reactor de pecho pegado al cuerpo
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 5);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(neckBackX + 1, neckY, 5, 3);
    ctx.fillStyle = Math.floor(tVis * 8) % 2 === 0 ? '#E879F9' : '#FFFFFF';
    ctx.fillRect(neckFrontX - 6, neckY, 4, 3);
  } else if (costume === 'fuego') {
    // Peto volcánico incandescente pegado a los hombros
    ctx.fillStyle = '#9A3412';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 5);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(neckBackX + 2, neckY, torsoW - 3, 3);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(neckFrontX - 7, neckY, 4, 2);
  } else if (costume === 'hielo') {
    // Bufanda glacial con cristal brillante
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 5);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(neckBackX + 1, neckY, torsoW - 2, 2);
    ctx.fillStyle = Math.floor(tVis * 5) % 2 === 0 ? '#FFFFFF' : '#7DD3FC';
    ctx.fillRect(neckFrontX - 6, neckY - 2, 3, 6);
  } else if (costume === 'galaxia') {
    // Collar nebulosa con broche estelar
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 5);
    ctx.fillStyle = '#7C3AED';
    ctx.fillRect(neckBackX + 2, neckY, torsoW - 4, 2);
    ctx.fillStyle = Math.floor(tVis * 6) % 2 === 0 ? '#FEF08A' : '#FFFFFF';
    ctx.fillRect(neckFrontX - 6, neckY - 1, 4, 4);
    ctx.fillRect(neckFrontX - 5, neckY - 2, 2, 6);
  } else if (costume === 'arcoiris') {
    // Cuello a rayas de colores
    const franjas = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8'];
    const fw = Math.max(3, Math.floor(torsoW / franjas.length));
    franjas.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(neckBackX + i * fw, neckY - 1, fw, 5);
    });
  } else if (costume === 'sakura') {
    // Kimono con solapa blanca, obi rosa y diadema de flor
    ctx.fillStyle = '#BE185D';
    ctx.fillRect(neckBackX, neckY - 1, torsoW, 6);
    ctx.fillStyle = '#FDF2F8';
    ctx.fillRect(neckBackX + 2, neckY - 1, 3, 4);
    ctx.fillRect(neckBackX + 5, neckY + 1, 3, 3);
    ctx.fillStyle = '#FBCFE8';
    ctx.fillRect(neckBackX, neckY + 3, torsoW, 2);
    const brilla = Math.floor(tVis * 4) % 2 === 0;
    ctx.fillStyle = brilla ? '#F472B6' : '#FBCFE8';
    ctx.fillRect(headX - 12, craniumY + 1, 4, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(headX - 11, craniumY + 2, 2, 2);
  }
  ctx.restore();
}

function drawCosmeticHat(ctx, hat, anchor, tVis) {
  if (!hat || hat === 'ninguno') return;
  ctx.save();
  const cx = anchor.headX;
  const cy = anchor.craniumY;

  if (hat === 'gorra') {
    // Gorra urbana pixel-art perfectamente centrada y ajustada a la cabeza
    ctx.fillStyle = '#BE123C';
    ctx.fillRect(cx - 12, cy - 3, 24, 5);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(cx - 10, cy - 6, 20, 4);
    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(cx - 2, cy - 8, 4, 2);
    // Logo pixel frontal
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx + 1, cy - 4, 3, 3);
    // Visera pegada a la frente hacia adelante
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx + 2, cy - 1, 16, 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx + 2, cy - 1, 14, 1);
  } else if (hat === 'corona') {
    // Corona real pixel-art apoyada directamente sobre el cráneo
    ctx.fillStyle = '#CA8A04';
    ctx.fillRect(cx - 12, cy - 1, 24, 3);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cx - 12, cy - 4, 24, 3);
    // 3 puntas simétricas
    ctx.fillRect(cx - 12, cy - 8, 4, 4);
    ctx.fillRect(cx - 2, cy - 10, 4, 6);
    ctx.fillRect(cx + 8, cy - 8, 4, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx - 11, cy - 9, 2, 2);
    ctx.fillRect(cx - 1, cy - 11, 2, 2);
    ctx.fillRect(cx + 9, cy - 9, 2, 2);
    // Gemas incrustadas
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(cx - 1, cy - 4, 3, 3);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(cx - 8, cy - 4, 2, 2);
    ctx.fillRect(cx + 7, cy - 4, 2, 2);
  } else if (hat === 'copa') {
    // Sombrero de gala centrado y encajado en la frente
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx - 14, cy - 1, 28, 3);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(cx - 9, cy - 12, 18, 11);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 7, cy - 11, 3, 8);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(cx - 9, cy - 4, 18, 3);
  } else if (hat === 'mago') {
    // Sombrero arcano pixel-art encajado en la cabeza
    ctx.fillStyle = '#4C1D95';
    ctx.fillRect(cx - 15, cy - 1, 30, 3);
    ctx.fillStyle = '#6D28D9';
    ctx.fillRect(cx - 10, cy - 5, 20, 4);
    ctx.fillRect(cx - 7, cy - 9, 14, 4);
    ctx.fillRect(cx - 5, cy - 13, 9, 4);
    ctx.fillRect(cx - 7, cy - 16, 5, 3);
    // Cinta y hebilla dorada
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cx - 10, cy - 3, 20, 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx - 1, cy - 4, 3, 3);
    if (Math.floor(tVis * 6) % 2 === 0) {
      ctx.fillRect(cx - 8, cy - 17, 3, 3);
    }
  } else if (hat === 'lentes') {
    // Visor Cyber pegado exactamente sobre la línea de los ojos
    const ey = anchor.eyesY;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(cx - 12, ey, 25, 6);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(cx - 9, ey + 1, 10, 4);
    ctx.fillStyle = '#E879F9';
    ctx.fillRect(cx + 2, ey + 1, 10, 4);
    ctx.fillStyle = '#FFFFFF';
    const glintOffset = Math.floor(tVis * 5) % 4;
    ctx.fillRect(cx - 8 + glintOffset, ey + 1, 3, 2);
  } else if (hat === 'halo') {
    // Halo pixel-art centrado exactamente en headX y cerca de la cabeza
    const hy = Math.round(cy - 10 + Math.sin(tVis * 5) * 1.2);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(cx - 9, hy, 18, 2);
    ctx.fillRect(cx - 12, hy + 2, 4, 2);
    ctx.fillRect(cx + 8, hy + 2, 4, 2);
    ctx.fillRect(cx - 9, hy + 4, 18, 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx - 7, hy, 14, 1);
    ctx.fillRect(cx - 7, hy + 4, 14, 1);
  } else if (hat === 'vikingo') {
    // Casco Valquiria pixel-art ceñido a la cabeza con cuernos simétricos
    ctx.fillStyle = '#475569';
    ctx.fillRect(cx - 12, cy - 4, 24, 5);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(cx - 9, cy - 7, 18, 3);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cx - 12, cy - 1, 24, 3);
    ctx.fillRect(cx - 1, cy + 1, 3, 3);
    // Cuernos pixel-art izquierdo y derecho
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(cx - 16, cy - 5, 4, 3);
    ctx.fillRect(cx - 18, cy - 9, 3, 5);
    ctx.fillRect(cx + 12, cy - 5, 4, 3);
    ctx.fillRect(cx + 15, cy - 9, 3, 5);
  }
  ctx.restore();
}

function drawBossProjectile(ctx, ob, tVis) {
  ctx.save();
  const x = Math.round(ob.x);
  const y = Math.round(ob.y);
  if (ob.projType === 'orb_lightning') {
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x + 4, y + 4, 16, 14);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(x + 10, y, 6, 7);
    ctx.fillRect(x + 6, y + 7, 12, 5);
    ctx.fillRect(x + 8, y + 12, 6, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 9, y + 8, 5, 3);
  } else if (ob.projType === 'traffic_cone') {
    ctx.fillStyle = '#9A3412';
    ctx.fillRect(x, y + ob.h - 3, 22, 3);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(x + 3, y + 12, 16, ob.h - 15);
    ctx.fillRect(x + 6, y + 5, 10, 7);
    ctx.fillRect(x + 8, y + 1, 6, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 5, y + 9, 12, 4);
  } else if (ob.projType === 'magma_rock') {
    ctx.fillStyle = '#F97316';
    ctx.fillRect(x + 16, y + 6, 10, 10);
    ctx.fillStyle = '#57534E';
    ctx.fillRect(x + 2, y + 3, 16, 16);
    ctx.fillStyle = '#292524';
    ctx.fillRect(x + 4, y + 1, 12, 3);
    ctx.fillStyle = Math.floor(tVis * 10) % 2 === 0 ? '#FEF08A' : '#F97316';
    ctx.fillRect(x + 6, y + 7, 5, 3);
    ctx.fillRect(x + 10, y + 12, 5, 3);
  } else if (ob.projType === 'laser_drone') {
    ctx.fillStyle = '#BE123C';
    ctx.fillRect(x, y + 4, 28, 10);
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(x + 2, y + 6, 24, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 4, y + 8, 18, 2);
  } else if (ob.projType === 'croc_fang') {
    // Onda / mordida esmeralda del Tárcoles
    ctx.fillStyle = '#065F46';
    ctx.fillRect(x + 2, y + 4, 22, 14);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(x + 4, y + 6, 18, 10);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(x, y + 4, 5, 4);
    ctx.fillRect(x, y + 14, 5, 4);
    ctx.fillRect(x + 7, y + 2, 4, 4);
  } else if (ob.projType === 'sonic_wave') {
    // Pulso ultrasónico espectral
    ctx.fillStyle = '#581C87';
    ctx.fillRect(x + 8, y + 2, 14, 18);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(x + 2, y + 4, 5, 14);
    ctx.fillRect(x + 9, y + 1, 5, 20);
    ctx.fillStyle = '#F0ABFC';
    ctx.fillRect(x, y + 7, 3, 8);
  } else if (ob.projType === 'plasma_saw') {
    // Sierra giratoria de plasma
    const spin = Math.floor(tVis * 16) % 2 === 0;
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 4, y + 4, 16, 16);
    ctx.fillStyle = spin ? '#22D3EE' : '#F43F5E';
    ctx.fillRect(x + 10, y, 4, 4);
    ctx.fillRect(x + 10, y + 20, 4, 4);
    ctx.fillRect(x, y + 10, 4, 4);
    ctx.fillRect(x + 20, y + 10, 4, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 9, y + 9, 6, 6);
  } else if (ob.projType === 'void_fire') {
    // Llama abisal de la Hidra Cibernética
    ctx.fillStyle = '#7E22CE';
    ctx.fillRect(x + 2, y + 3, 24, 16);
    ctx.fillStyle = '#E879F9';
    ctx.fillRect(x + 5, y + 6, 16, 10);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x + 1, y + 8, 10, 6);
  }
  ctx.restore();
}

function drawBossEntity(ctx, b, W, groundY, fg, tVis, tr = (s) => s) {
  ctx.save();
  const bx = Math.round(b.x);
  const by = Math.round(b.y);
  const flash = b.hitFlash > 0;

  if (b.enraged) {
    ctx.fillStyle = Math.floor(tVis * 10) % 2 === 0 ? 'rgba(244, 63, 94, 0.28)' : 'rgba(251, 113, 133, 0.16)';
    ctx.fillRect(bx - 6, by - 6, b.w + 12, b.h + 12);
  }

  if (b.kind === 'nube') {
    // Jefe pixel-art: Aguacero Tico
    const cMain = flash ? '#FFFFFF' : b.enraged ? '#312E81' : '#334155';
    const cTop = flash ? '#FFFFFF' : b.enraged ? '#4338CA' : '#475569';
    ctx.fillStyle = cMain;
    ctx.fillRect(bx + 6, by + 16, 60, 22);
    ctx.fillRect(bx + 14, by + 8, 44, 10);
    ctx.fillStyle = cTop;
    ctx.fillRect(bx + 22, by + 3, 28, 7);
    // Ojos eléctricos pixel-art
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx + 16, by + 20, 10, 8);
    ctx.fillRect(bx + 36, by + 20, 10, 8);
    ctx.fillStyle = b.enraged ? '#F43F5E' : '#FACC15';
    ctx.fillRect(bx + 18, by + 22, 6, 4);
    ctx.fillRect(bx + 38, by + 22, 6, 4);
    if (Math.floor(tVis * 8) % 2 === 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(bx + 28, by + 38, 6, 6);
      ctx.fillRect(bx + 24, by + 44, 6, 6);
      ctx.fillRect(bx + 28, by + 50, 5, 6);
    }
  } else if (b.kind === 'presa') {
    // Jefe pixel-art: Camión blindado Presa de la 27
    ctx.fillStyle = flash ? '#FFFFFF' : b.enraged ? '#991B1B' : '#DC2626';
    ctx.fillRect(bx + 4, by + 14, 64, 24);
    ctx.fillRect(bx + 16, by + 3, 42, 12);
    ctx.fillStyle = '#F87171';
    ctx.fillRect(bx + 18, by + 4, 38, 3);
    // Parabrisas y faros
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bx + 18, by + 7, 14, 8);
    ctx.fillRect(bx + 36, by + 7, 16, 8);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(bx + 2, by + 22, 5, 8);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(bx, by + 33, 68, 4);
    // Ruedas pixel-art
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx + 12, by + 38, 14, 12);
    ctx.fillRect(bx + 46, by + 38, 14, 12);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(bx + 16, by + 42, 6, 4);
    ctx.fillRect(bx + 50, by + 42, 6, 4);
  } else if (b.kind === 'volcan') {
    // Jefe pixel-art: Coloso del Irazú
    ctx.fillStyle = flash ? '#FFFFFF' : '#44403C';
    ctx.fillRect(bx + 4, by + 32, 64, 18);
    ctx.fillRect(bx + 10, by + 18, 52, 14);
    ctx.fillRect(bx + 18, by + 6, 36, 12);
    // Magma pixel-art
    ctx.fillStyle = b.enraged ? '#F43F5E' : '#F97316';
    ctx.fillRect(bx + 20, by + 4, 32, 6);
    ctx.fillRect(bx + 31, by + 10, 8, 20);
    ctx.fillRect(bx + 24, by + 24, 6, 12);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(bx + 16, by + 20, 8, 5);
    ctx.fillRect(bx + 44, by + 20, 8, 5);
  } else if (b.kind === 'croc') {
    // Jefe pixel-art: Lagarto del Tárcoles
    ctx.fillStyle = flash ? '#FFFFFF' : b.enraged ? '#064E3B' : '#047857';
    ctx.fillRect(bx + 12, by + 18, 56, 26);
    ctx.fillRect(bx, by + 16, 32, 12);
    ctx.fillRect(bx + 2, by + 34, 28, 8);
    // Escamas dorsales
    ctx.fillStyle = b.enraged ? '#F43F5E' : '#34D399';
    ctx.fillRect(bx + 24, by + 12, 8, 6);
    ctx.fillRect(bx + 38, by + 12, 8, 6);
    ctx.fillRect(bx + 52, by + 12, 8, 6);
    // Colmillos y ojo reptil
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(bx + 4, by + 28, 4, 5);
    ctx.fillRect(bx + 12, by + 28, 4, 5);
    ctx.fillRect(bx + 20, by + 28, 4, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 24, by + 19, 7, 5);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx + 26, by + 20, 3, 3);
  } else if (b.kind === 'vampiro') {
    // Jefe pixel-art: Murciélago Espectral
    const wingOff = Math.floor(tVis * 9) % 2 === 0 ? -5 : 5;
    ctx.fillStyle = flash ? '#FFFFFF' : b.enraged ? '#4C1D95' : '#3B0764';
    // Alas batientes
    ctx.fillRect(bx + 2, by + 14 + wingOff, 20, 16);
    ctx.fillRect(bx + 50, by + 14 + wingOff, 20, 16);
    // Cuerpo y orejas
    ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
    ctx.fillRect(bx + 20, by + 12, 32, 28);
    ctx.fillRect(bx + 22, by + 3, 7, 10);
    ctx.fillRect(bx + 43, by + 3, 7, 10);
    // Ojos y colmillos
    ctx.fillStyle = b.enraged ? '#FEF08A' : '#F43F5E';
    ctx.fillRect(bx + 25, by + 20, 7, 5);
    ctx.fillRect(bx + 40, by + 20, 7, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx + 29, by + 32, 4, 5);
    ctx.fillRect(bx + 39, by + 32, 4, 5);
  } else if (b.kind === 'mecha') {
    // Jefe pixel-art: Mecha-Tico MK-IV
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.fillRect(bx + 14, by + 12, 46, 30);
    ctx.fillRect(bx + 22, by + 2, 28, 12);
    // Piernas mecánicas y cañón frontal
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bx + 18, by + 42, 12, 8);
    ctx.fillRect(bx + 42, by + 42, 12, 8);
    ctx.fillRect(bx, by + 22, 16, 10);
    // Visor láser y núcleo
    ctx.fillStyle = b.enraged ? '#F43F5E' : '#22D3EE';
    ctx.fillRect(bx + 24, by + 6, 18, 4);
    ctx.fillRect(bx + 28, by + 22, 14, 10);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 12, by + 12, 8, 6);
    ctx.fillRect(bx + 52, by + 12, 8, 6);
  } else if (b.kind === 'dragon') {
    // Jefe Supremo pixel-art: Hidra Cibernética
    const wingY = Math.floor(tVis * 8) % 2 === 0 ? -4 : 4;
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.fillRect(bx + 14, by + 14, 48, 28);
    ctx.fillRect(bx + 2, by + 10, 24, 16);
    // Alas de energía y cuernos dorados
    ctx.fillStyle = b.enraged ? '#E11D48' : '#9333EA';
    ctx.fillRect(bx + 34, by + 2 + wingY, 34, 16);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 16, by + 2, 6, 9);
    ctx.fillRect(bx + 26, by + 4, 6, 8);
    // Ojo y fauces incandescentes
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(bx + 10, by + 14, 6, 4);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(bx + 2, by + 22, 16, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(bx + 24, by + 24, 20, 6);
  } else if (b.kind === 'tucan') {
    // Jefe #9 pixel-art: Tucán Sónico del Poás
    const wingY = Math.floor(tVis * 10) % 2 === 0 ? -4 : 4;
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.fillRect(bx + 22, by + 12, 40, 26);
    ctx.fillRect(bx + 36, by + 4 + wingY, 26, 12);
    // Pecho amarillo vibrante y pico arcoíris enorme
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 20, by + 18, 14, 16);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(bx + 2, by + 14, 20, 10);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(bx + 2, by + 22, 14, 4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bx + 24, by + 15, 5, 5);
  } else if (b.kind === 'kraken') {
    // Jefe #10 pixel-art: Kraken del Pacífico
    const tentShift = Math.floor(tVis * 8) % 2 === 0 ? 0 : 4;
    ctx.fillStyle = flash ? '#FFFFFF' : b.enraged ? '#BE185D' : '#6D28D9';
    ctx.fillRect(bx + 14, by + 6, 44, 26);
    ctx.fillRect(bx + 20, by + 2, 32, 8);
    // Tentáculos animados
    ctx.fillStyle = '#06B6D4';
    ctx.fillRect(bx + 6, by + 32 + tentShift, 10, 14);
    ctx.fillRect(bx + 22, by + 34 - tentShift, 10, 14);
    ctx.fillRect(bx + 38, by + 32 + tentShift, 10, 14);
    ctx.fillRect(bx + 54, by + 34 - tentShift, 10, 14);
    // Ojos bioluminiscentes
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(bx + 22, by + 16, 7, 7);
    ctx.fillRect(bx + 42, by + 16, 7, 7);
  } else if (b.kind === 'jaguar') {
    // Jefe #11 pixel-art: Jaguar de Corcovado
    const pounce = Math.floor(tVis * 9) % 2 === 0 ? 0 : 2;
    ctx.fillStyle = flash ? '#FFFFFF' : '#D97706';
    ctx.fillRect(bx + 16, by + 16 + pounce, 48, 22);
    ctx.fillRect(bx + 4, by + 12 + pounce, 22, 18);
    // Manchas negras y patas
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bx + 26, by + 20 + pounce, 6, 6);
    ctx.fillRect(bx + 40, by + 24 + pounce, 6, 6);
    ctx.fillRect(bx + 52, by + 18 + pounce, 6, 6);
    ctx.fillRect(bx + 18, by + 38, 8, 10);
    ctx.fillRect(bx + 50, by + 38, 8, 10);
    // Ojo esmeralda y colmillos
    ctx.fillStyle = '#10B981';
    ctx.fillRect(bx + 10, by + 16 + pounce, 6, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx + 6, by + 26 + pounce, 4, 5);
  } else if (b.kind === 'titan') {
    // Jefe Final #12 pixel-art: Titán Omega Synodos
    const pulse = Math.floor(tVis * 12) % 2 === 0;
    ctx.fillStyle = flash ? '#FFFFFF' : '#501228';
    ctx.fillRect(bx + 12, by + 10, 48, 34);
    // Corona dorada
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(bx + 18, by + 2, 6, 8);
    ctx.fillRect(bx + 32, by, 8, 10);
    ctx.fillRect(bx + 48, by + 2, 6, 8);
    // Núcleo de energía cian pulsante
    ctx.fillStyle = pulse ? '#22D3EE' : '#F472B6';
    ctx.fillRect(bx + 28, by + 20, 16, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx + 32, by + 24, 8, 6);
    // Visor láser
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(bx + 14, by + 14, 44, 4);
  } else {
    // Jefe pixel-art: Megadron Neón
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.fillRect(bx + 8, by + 14, 56, 20);
    ctx.fillRect(bx + 18, by + 8, 36, 8);
    ctx.fillStyle = b.enraged ? '#F43F5E' : '#22D3EE';
    ctx.fillRect(bx + 8, by + 14, 56, 3);
    ctx.fillRect(bx + 8, by + 31, 56, 3);
    ctx.fillRect(bx, by + 21, 10, 6);
    ctx.fillStyle = b.enraged ? '#FEF08A' : '#E879F9';
    ctx.fillRect(bx + 24, by + 19, 12, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx + 27, by + 22, 5, 4);
  }

  // Barra de vida superior estilo Arcade / RPG
  const barW = 204;
  const barX = Math.round(W / 2 - barW / 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(barX - 3, 9, barW + 6, 16);
  const hpRatio = Math.max(0, b.hp / b.maxHp);
  ctx.fillStyle = b.enraged ? '#E11D48' : '#F43F5E';
  ctx.fillRect(barX, 12, Math.round(hpRatio * barW), 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(barX, 12, Math.round(hpRatio * barW), 3);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  for (let s = 1; s < b.maxHp; s++) {
    const sx = Math.round(barX + (barW / b.maxHp) * s);
    ctx.fillRect(sx, 12, 2, 10);
  }

  ctx.fillStyle = fg;
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const rageTag = b.enraged ? ` ${tr('🔥FURIA')}` : '';
  const chargeTag = ` • ⚡${b.autoCharge || 0}/4`;
  ctx.fillText(`${tr('OLEADA')} #${b.wave || 1} ${tr(b.name)}${rageTag} (${b.hp}/${b.maxHp})${chargeTag}`, W / 2, 36);
  ctx.textAlign = 'left';
  ctx.restore();
}

function playRetroSound(audioCtxRef, type, muted) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;

    if (type === 'jump') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'milestone') {
      const notes = [660, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.07, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.12);
      });
    } else if (type === 'bonus') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.setValueAtTime(988, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === 'achievement') {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.085, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.16);
      });
    } else if (type === 'hit') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  } catch {
    // Audio opcional si el navegador bloquea reproducción
  }
}

export function MinijuegoDino({
  compact = false,
  onGameStart,
  onGameOver,
  unlockedRewardCodes = [],
  huellitasBalance = 0,
  onRedeemReward
}) {
  const { esClaro, esMorado } = useTema();
  const { tl } = useIdioma();
  const tlRef = useRef(tl);
  tlRef.current = tl;
  const { isLoggedIn } = useSesion();
  const canvasRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);

  const [estadoJuego, setEstadoJuego] = useState('idle'); // 'idle' | 'running' | 'paused' | 'gameover'
  const [personaje, setPersonaje] = useState('argos');
  const [dificultad, setDificultad] = useState(() => {
    try {
      const saved = localStorage.getItem('synodos_argos_difficulty');
      return saved && DIFFICULTY_PRESETS[saved] ? saved : 'normal';
    } catch {
      return 'normal';
    }
  });
  const [sombrero, setSombrero] = useState(() => {
    try {
      const saved = localStorage.getItem('synodos_argos_hat') || 'ninguno';
      const item = HAT_CATALOG.find((h) => h.id === saved);
      return isLoggedIn || item?.free ? saved : 'ninguno';
    } catch {
      return 'ninguno';
    }
  });
  const [disfraz, setDisfraz] = useState(() => {
    try {
      const saved = localStorage.getItem('synodos_argos_costume') || 'clasico';
      const item = COSTUME_CATALOG.find((c) => c.id === saved);
      return isLoggedIn || item?.free ? saved : 'clasico';
    } catch {
      return 'clasico';
    }
  });
  const [avisoCuentaArmario, setAvisoCuentaArmario] = useState(false);
  const [avisoHuellitas, setAvisoHuellitas] = useState('');
  const [canjeandoDisfraz, setCanjeandoDisfraz] = useState(false);

  // Asegura que un disfraz guardado en localStorage sin desbloquear con Huellitas vuelva a 'clasico'
  useEffect(() => {
    const item = COSTUME_CATALOG.find((c) => c.id === disfraz);
    if (item && !item.free && item.rewardCode && !unlockedRewardCodes.includes(item.rewardCode)) {
      setDisfraz('clasico');
    }
  }, [disfraz, unlockedRewardCodes]);
  const dificultadRef = useRef(dificultad);
  const sombreroRef = useRef(sombrero);
  const disfrazRef = useRef(disfraz);
  dificultadRef.current = dificultad;
  const hatActual = HAT_CATALOG.find((h) => h.id === sombrero);
  const costumeActual = COSTUME_CATALOG.find((c) => c.id === disfraz);
  sombreroRef.current = isLoggedIn || hatActual?.free ? sombrero : 'ninguno';
  disfrazRef.current = isLoggedIn || costumeActual?.free ? disfraz : 'clasico';
  const [silenciado, setSilenciado] = useState(false);
  const [puntajeUI, setPuntajeUI] = useState(0);
  const [logrosResumen, setLogrosResumen] = useState(() => obtenerResumenLogros());
  const [logroToast, setLogroToast] = useState(null);
  const toastTimerRef = useRef(null);
  const [recordUI, setRecordUI] = useState(() => {
    if (!isLoggedIn) return 0;
    try {
      return Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!isLoggedIn) {
      setRecordUI(0);
      gameRef.current.highScore = 0;
    } else {
      try {
        const saved = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
        setRecordUI(saved);
        gameRef.current.highScore = saved;
      } catch {
        setRecordUI(0);
      }
    }
  }, [isLoggedIn]);

  const mostrarCelebracionLogros = useCallback(
    (listaNuevos) => {
      setLogrosResumen(obtenerResumenLogros());
      if (!Array.isArray(listaNuevos) || listaNuevos.length === 0) return;
      const primero = listaNuevos[0];
      setLogroToast(
        listaNuevos.length > 1
          ? {
              icono: primero.icono,
              titulo: `${tlRef.current(primero.titulo)} (+${listaNuevos.length - 1})`
            }
          : { icono: primero.icono, titulo: tlRef.current(primero.titulo) }
      );
      playRetroSound(audioCtxRef, 'achievement', silenciado);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setLogroToast(null);
      }, 3600);
    },
    [silenciado]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const gameRef = useRef({
    status: 'idle',
    score: 0,
    highScore: recordUI,
    speed: 6.4,
    distance: 0,
    lastMilestone: 0,
    flashTimer: 0,
    flashScoreValue: 0,
    nightMode: false,
    dino: {
      x: 54,
      y: 0, // relativo al suelo (0 = en suelo, negativo = en el aire)
      vy: 0,
      jumping: false,
      ducking: false,
      animTimer: 0,
      animFrame: 0
    },
    obstacles: [],
    bonuses: [],
    popups: [],
    clouds: [
      { x: 180, y: 38, w: 42 },
      { x: 460, y: 24, w: 54 },
      { x: 710, y: 52, w: 36 }
    ],
    stars: [
      { x: 120, y: 28 },
      { x: 290, y: 46 },
      { x: 520, y: 22 },
      { x: 680, y: 40 }
    ],
    pebbles: Array.from({ length: 24 }, (_, i) => ({
      x: i * 38 + (i % 3) * 9,
      w: (i % 3) + 2,
      yOff: (i % 2) * 4 + 4
    })),
    spawnCooldown: 55
  });
  const onGameStartRef = useRef(onGameStart);
  const onGameOverRef = useRef(onGameOver);
  onGameStartRef.current = onGameStart;
  onGameOverRef.current = onGameOver;

  const guardarRecord = useCallback((nuevoRecord) => {
    if (!isLoggedIn) return;
    setRecordUI(nuevoRecord);
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(nuevoRecord));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [isLoggedIn]);

  const reiniciarPartida = useCallback(() => {
    const preset = DIFFICULTY_PRESETS[dificultadRef.current] || DIFFICULTY_PRESETS.normal;
    const g = gameRef.current;
    g.status = 'running';
    g.score = 0;
    g.speed = preset.baseSpeed;
    g.distance = 0;
    g.runProgress = 0;
    g.lastVariant = 'small';
    g.invulnTimer = 0;
    g.lastMilestone = 0;
    g.flashTimer = 0;
    g.nightMode = false;
    g.dino = {
      x: 54,
      y: 0,
      vy: 0,
      jumping: false,
      jumpsLeft: 2,
      ducking: false,
      animTimer: 0,
      animFrame: 0
    };
    g.obstacles = [];
    g.bonuses = [];
    g.popups = [];
    g.shield = false;
    g.doubleTimer = 0;
    g.combo = 0;
    g.comboTimer = 0;
    g.boss = null;
    g.bossWave = 0;
    g.nextBossScore = preset.bossInterval;
    g.nextBossProgress = preset.bossInterval;
    g.laserTimer = 0;
    g.bonusesRun = 0;
    g.pterosDodgedRun = 0;
    g.spawnCooldown = 62;
    setPuntajeUI(0);
    setEstadoJuego('running');
    onGameStartRef.current?.();
    playRetroSound(audioCtxRef, 'jump', silenciado);
  }, [silenciado]);

  const saltar = useCallback(() => {
    const g = gameRef.current;
    if (g.status === 'idle' || g.status === 'gameover') {
      reiniciarPartida();
      return;
    }
    if (g.status !== 'running') return;
    if (!g.dino.jumping) {
      g.dino.vy = -12.6;
      g.dino.jumping = true;
      g.dino.jumpsLeft = 1;
      g.dino.ducking = false;
      playRetroSound(audioCtxRef, 'jump', silenciado);
    } else if ((g.dino.jumpsLeft ?? 0) > 0) {
      // Doble salto aéreo con las alitas de ARGOS
      g.dino.vy = -10.8;
      g.dino.jumpsLeft = 0;
      g.dino.ducking = false;
      g.popups.push({ x: g.dino.x + 8, y: 182 + g.dino.y - 26, life: 24, text: '🪽', color: '#22D3EE' });
      playRetroSound(audioCtxRef, 'jump', silenciado);
    }
  }, [reiniciarPartida, silenciado]);

  const cortarSalto = useCallback(() => {
    const g = gameRef.current;
    if (g.status === 'running' && g.dino.jumping && g.dino.vy < -5.5) {
      g.dino.vy = -5.5;
    }
  }, []);

  const setAgachado = useCallback((activo) => {
    const g = gameRef.current;
    if (g.status !== 'running') return;
    g.dino.ducking = activo;
    if (activo && g.dino.jumping && g.dino.vy < 7) {
      g.dino.vy += 4.5; // Caída rápida estilo Chrome Dino
    }
  }, []);

  const alternarPausa = useCallback(() => {
    const g = gameRef.current;
    if (g.status === 'running') {
      g.status = 'paused';
      setEstadoJuego('paused');
    } else if (g.status === 'paused') {
      g.status = 'running';
      setEstadoJuego('running');
    }
  }, []);

  // Controles de teclado
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        saltar();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setAgachado(true);
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        alternarPausa();
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        cortarSalto();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setAgachado(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [saltar, cortarSalto, setAgachado, alternarPausa]);

  // Bucle principal de animación y dibujo en Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const W = 800;
    const H = compact ? 200 : 240;
    const groundY = H - 34;

    let lastTime = performance.now();

    const loop = (now) => {
      const dt = Math.min((now - lastTime) / 16.6667, 2.2); // normalizado a 60fps
      lastTime = now;

      const g = gameRef.current;

      // Colores adaptativos según tema + ciclo día/noche cada 700 pts
      const invertidoNoche = g.nightMode;
      let bg = esClaro ? '#F8FAFC' : esMorado ? '#170B12' : '#0F172A';
      let fg = esClaro ? '#334155' : esMorado ? '#FDF2F6' : '#E2E8F0';
      let accent = esClaro ? '#501228' : '#F27B91';
      let mutedLine = esClaro ? '#CBD5E1' : esMorado ? '#4A2036' : '#334155';

      if (invertidoNoche) {
        bg = esClaro ? '#0F172A' : '#F8FAFC';
        fg = esClaro ? '#E2E8F0' : '#1E293B';
        mutedLine = esClaro ? '#334155' : '#CBD5E1';
      }

      if (g.status === 'running') {
        // Curva de dificultad moderada y progresiva basada en distancia real corrida (sin saltos bruscos por combos)
        const preset = DIFFICULTY_PRESETS[dificultadRef.current] || DIFFICULTY_PRESETS.normal;
        g.runProgress = (g.runProgress || 0) + g.speed * 0.14 * dt;
        const factorCurva = 1 - Math.exp(-g.runProgress / preset.rampScale);
        g.speed = preset.baseSpeed + (preset.maxSpeed - preset.baseSpeed) * factorCurva;
        g.distance += g.speed * 0.16 * preset.mult * dt;
        const nuevoScore = Math.floor(g.distance);

        if (nuevoScore !== g.score) {
          g.score = nuevoScore;
          setPuntajeUI(nuevoScore);

          // Ciclo día/noche cada 700 puntos (dura 250 puntos de noche)
          const modCiclo = nuevoScore % 950;
          g.nightMode = modCiclo >= 700;

          // Sonido y parpadeo cada 100 puntos
          const hito = Math.floor(nuevoScore / 100) * 100;
          if (hito > 0 && hito > g.lastMilestone) {
            g.lastMilestone = hito;
            g.flashTimer = 48;
            g.flashScoreValue = hito;
            playRetroSound(audioCtxRef, 'milestone', silenciado);
          }

          if (isLoggedIn && nuevoScore % 10 === 0) {
            const { recienDesbloqueados } = evaluarLogrosEnVivo({
              score: nuevoScore,
              uncommittedScore: nuevoScore,
              bonusesRun: g.bonusesRun || 0,
              uncommittedBonuses: g.bonusesRun || 0,
              pterosDodgedRun: g.pterosDodgedRun || 0
            });
            if (recienDesbloqueados.length > 0) {
              mostrarCelebracionLogros(recienDesbloqueados);
            }
          }
        }

        if (g.flashTimer > 0) {
          g.flashTimer -= dt;
        }

        // Física del personaje
        const d = g.dino;
        if (d.jumping) {
          d.vy += 0.68 * dt;
          d.y += d.vy * dt;
          if (d.y >= 0) {
            d.y = 0;
            d.vy = 0;
            d.jumping = false;
            d.jumpsLeft = 2;
          }
        }

        // Temporizadores de Power-Ups, Invulnerabilidad post-escudo, Combo y Láser contra Boss
        if (g.doubleTimer > 0) g.doubleTimer -= dt;
        if (g.laserTimer > 0) g.laserTimer -= dt;
        if (g.invulnTimer > 0) g.invulnTimer -= dt;
        if (g.comboTimer > 0) {
          g.comboTimer -= dt;
          if (g.comboTimer <= 0) g.combo = 0;
        }

        // Aparición y lógica de BOSS basada en progreso real (8 Jefes + furia extrema en Pesadilla)
        const esPesadilla = preset.id === 'pesadilla';
        if (!g.boss && g.runProgress >= (g.nextBossProgress || preset.bossInterval)) {
          const waveIndex = g.bossWave || 0;
          const tpl = BOSS_CATALOG[waveIndex % BOSS_CATALOG.length];
          const waveNum = waveIndex + 1;
          const waveScale = esPesadilla ? Math.floor(waveIndex * 1.4) : Math.floor(waveIndex * 0.75);
          const totalHp = tpl.baseHp + preset.bossHpBonus + waveScale;
          // Despejar obstáculos lejanos para que la entrada del Jefe sea limpia
          g.obstacles = g.obstacles.filter((ob) => ob.x < W - 150);
          g.boss = {
            name: tpl.name,
            x: W - 96,
            y: tpl.floating ? 40 : groundY - 50,
            w: 72,
            h: 50,
            hp: totalHp,
            maxHp: totalHp,
            baseAttack: Math.max(esPesadilla ? 42 : 58, (esPesadilla ? tpl.baseAttack - 16 : tpl.baseAttack) - waveIndex * 2),
            attackTimer: esPesadilla ? 42 : 65,
            hitFlash: 0,
            kind: tpl.kind,
            floating: tpl.floating,
            proj: tpl.proj,
            wave: waveNum,
            enraged: false,
            autoCharge: 0
          };
          g.popups.push({
            x: W / 2 - 96,
            y: 74,
            life: 78,
            text: esPesadilla ? `💀 ¡PESADILLA #${waveNum}: ${g.boss.name}!` : `⚠️ ¡JEFE #${waveNum}: ${g.boss.name}!`,
            color: '#F43F5E'
          });
          playRetroSound(audioCtxRef, 'achievement', silenciado);
        }

        if (g.boss) {
          const b = g.boss;
          if (b.hitFlash > 0) b.hitFlash -= dt;
          const enrageThreshold = esPesadilla ? 0.65 : 0.45;
          const shouldEnrage = b.hp <= Math.ceil(b.maxHp * enrageThreshold);
          if (shouldEnrage && !b.enraged) {
            b.enraged = true;
            g.popups.push({ x: b.x - 50, y: b.y + 10, life: 55, text: '🔥 ¡FASE FURIA!', color: '#FB7185' });
          }
          if (b.floating) {
            const oscSpeed = b.enraged ? (esPesadilla ? 0.22 : 0.14) : 0.09;
            b.y = 38 + Math.sin(g.distance * oscSpeed) * (b.enraged ? (esPesadilla ? 24 : 18) : 13);
          } else {
            b.x = W - 96 + Math.sin(g.distance * (b.enraged ? 0.22 : 0.08)) * (esPesadilla ? 14 : 8);
          }
          b.attackTimer -= dt;
          if (b.attackTimer <= 0) {
            const cooldownFactor = b.enraged ? (esPesadilla ? 0.72 : 0.85) : 1;
            b.attackTimer = Math.max(esPesadilla ? 38 : 56, b.baseAttack * cooldownFactor);
            const rollHeight = Math.random();
            const projY =
              rollHeight < 0.46
                ? groundY - 26
                : rollHeight < 0.78
                  ? groundY - 48
                  : groundY - 72;
            g.obstacles.push({
              kind: 'boss_proj',
              projType: b.proj,
              x: b.x - 12,
              y: projY,
              w: 26,
              h: 22,
              anim: 0
            });
            // En modo Pesadilla (especialmente en Furia), el Jefe lanza ráfagas dobles escalonadas (bajo + medio/alto)
            if (esPesadilla && (b.enraged || Math.random() < 0.5)) {
              const secondY = projY >= groundY - 30 ? groundY - 50 : groundY - 26;
              g.obstacles.push({
                kind: 'boss_proj',
                projType: b.proj,
                x: b.x + 150,
                y: secondY,
                w: 26,
                h: 22,
                anim: 0
              });
              b.attackTimer += 16;
            }
            // Hueso de munición láser garantizado y bien separado del proyectil
            g.bonuses.push({
              kind: 'bone',
              x: b.x - 95,
              y: groundY - (projY < groundY - 35 ? 24 : 64),
              w: 22,
              h: 16
            });
          }
        }

        d.animTimer += dt * (g.speed / 6.4);
        if (d.animTimer >= 5.5) {
          d.animTimer = 0;
          d.animFrame = d.animFrame === 0 ? 1 : 0;
        }

        // Nubes y piedras del suelo
        g.clouds.forEach((c) => {
          c.x -= g.speed * 0.22 * dt;
          if (c.x + c.w < -20) {
            c.x = W + 30 + Math.random() * 120;
            c.y = 20 + Math.random() * 48;
          }
        });

        g.pebbles.forEach((p) => {
          p.x -= g.speed * dt;
          if (p.x < -10) {
            p.x = W + Math.random() * 40;
          }
        });

        // Generación de obstáculos por etapas graduales (pausada durante Jefe para evitar cruces imposibles)
        if (!g.boss) {
          g.spawnCooldown -= dt;
        }
        if (!g.boss && g.spawnCooldown <= 0) {
          const prog = g.runProgress || 0;
          const aereoUnlock = esPesadilla ? 45 : 160;
          const probAereo =
            prog < aereoUnlock
              ? 0
              : esPesadilla
                ? Math.min(0.52, 0.28 + (prog / 900) * 0.24)
                : Math.min(0.36, 0.14 + ((prog - 160) / 1600) * 0.22);
          const puedeAereo = prog >= aereoUnlock && Math.random() < probAereo;
          if (puedeAereo) {
            const alturas = [groundY - 26, groundY - 48, groundY - 72];
            const py = alturas[Math.floor(Math.random() * alturas.length)];
            const oscUnlock = esPesadilla ? 80 : 480;
            const oscila = prog >= oscUnlock && Math.random() < preset.pteroOscProb;
            g.obstacles.push({
              kind: 'ptero',
              x: W + 24,
              y: py,
              baseY: oscila ? Math.min(groundY - 38, Math.max(groundY - 68, py)) : py,
              oscillate: oscila,
              oscAmp: esPesadilla ? 13 : 7,
              oscFreq: esPesadilla ? 0.14 : 0.09,
              oscPhase: Math.random() * Math.PI * 2,
              w: 44,
              h: 22,
              anim: 0
            });
            g.lastVariant = 'ptero';

            if (Math.random() < 0.42) {
              g.bonuses.push({
                kind: 'bone',
                x: W + 82,
                y: groundY - 38,
                w: 20,
                h: 15
              });
            }
          } else {
            const r = Math.random();
            let variant = 'small';
            let w = 18;
            let h = 30;
            // En Pesadilla entran triples y dobles casi de inmediato; en Normal/Veterano por etapas suaves
            const tripleUnlock = esPesadilla ? 40 : 340;
            const doubleUnlock = esPesadilla ? 0 : 140;
            const tripleThresh = esPesadilla ? 0.56 : 0.78;
            const doubleThresh = esPesadilla ? 0.26 : 0.52;
            if (prog >= tripleUnlock && (esPesadilla || g.lastVariant !== 'triple') && r > tripleThresh) {
              variant = 'triple';
              w = 58;
              h = 44;
            } else if (prog >= doubleUnlock && r > doubleThresh) {
              variant = 'double';
              w = 42;
              h = 44;
            } else if (r > (esPesadilla ? 0.1 : 0.34)) {
              variant = 'tall';
              w = 24;
              h = 44;
            }
            g.lastVariant = variant;
            g.obstacles.push({
              kind: 'cactus',
              variant,
              x: W + 24,
              y: groundY - h,
              w,
              h
            });

            if (Math.random() < (esPesadilla ? 0.5 : 0.62)) {
              const enSueloSeguro = Math.random() < 0.48;
              const rollPower = Math.random();
              const shieldChance = esPesadilla ? 0.11 : 0.18;
              const bonusKind = !g.shield && rollPower < shieldChance ? 'shield' : rollPower < 0.28 ? 'coffee' : 'bone';
              g.bonuses.push({
                kind: bonusKind,
                x: enSueloSeguro ? W + 125 + w : W + 24 + w * 0.5,
                y: enSueloSeguro ? groundY - 24 : groundY - 62,
                w: 22,
                h: 16
              });
            }
          }

          // En Normal/Veterano distancia amplia; en Pesadilla brechas mucho más exigentes y tensas
          const extraSpeed = Math.max(0, g.speed - preset.baseSpeed);
          const extraPorAncho = g.lastVariant === 'triple' ? (esPesadilla ? 32 : 55) : g.lastVariant === 'double' ? 20 : 0;
          const targetGapPx = preset.baseGapPx + extraPorAncho + extraSpeed * preset.speedGapScale;
          const minFrames = Math.max(esPesadilla ? 43 : 60, targetGapPx / g.speed);
          const extraFrames = (esPesadilla ? 14 : 26) + extraSpeed * (esPesadilla ? 1.1 : 2.0);
          g.spawnCooldown = minFrames + Math.random() * extraFrames;
        }

        // Mover obstáculos y evaluar colisión con hitbox justa
        const scale = 3;
        const isDuck = d.ducking && !d.jumping;
        const playerW = personaje === 'argos' ? 40 : personaje === 'perrito' ? 38 : isDuck ? 44 : 36;
        const playerH =
          personaje === 'argos'
            ? isDuck
              ? 21
              : 32
            : personaje === 'perrito'
              ? isDuck
                ? 20
                : 28
              : isDuck
                ? 24
                : 40;
        const playerX = d.x + 4;
        const playerY = groundY - playerH + d.y + 3;

        for (let i = g.obstacles.length - 1; i >= 0; i--) {
          const ob = g.obstacles[i];
          const velFactor =
            ob.kind === 'boss_proj'
              ? esPesadilla
                ? 1.18
                : 1.04
              : ob.kind === 'ptero'
                ? esPesadilla
                  ? 1.15
                  : 1.04
                : 1;
          ob.x -= g.speed * velFactor * dt;
          if (ob.kind === 'ptero') {
            ob.anim += 0.14 * dt;
            if (ob.oscillate) {
              ob.y = ob.baseY + Math.sin(g.distance * (ob.oscFreq || 0.09) + ob.oscPhase) * (ob.oscAmp || 7);
            }
          }

          // Hitbox indulgente (6px de margen) e invulnerabilidad breve tras romper escudo
          const ox = ob.x + 6;
          const oy = ob.y + 6;
          const ow = Math.max(6, ob.w - 12);
          const oh = Math.max(6, ob.h - 10);

          if (
            (g.invulnTimer || 0) <= 0 &&
            playerX < ox + ow &&
            playerX + playerW - 10 > ox &&
            playerY < oy + oh &&
            playerY + playerH - 5 > oy
          ) {
            // Si ARGOS tiene Escudo Burbuja activo, absorbe el golpe y da breve inmunidad
            if (g.shield) {
              g.shield = false;
              g.invulnTimer = 48;
              g.obstacles.splice(i, 1);
              g.popups.push({ x: playerX, y: playerY - 12, life: 45, text: '🛡️ ¡ESCUDO!', color: '#38BDF8' });
              playRetroSound(audioCtxRef, 'bonus', silenciado);
              continue;
            }
            g.status = 'gameover';
            setEstadoJuego('gameover');
            onGameOverRef.current?.(g.score);
            if (isLoggedIn) {
              const { recienDesbloqueados } = registrarFinPartidaLogros({
                score: g.score,
                bonusesRun: g.bonusesRun || 0,
                pterosDodgedRun: g.pterosDodgedRun || 0
              });
              mostrarCelebracionLogros(recienDesbloqueados);
              if (g.score > g.highScore) {
                g.highScore = g.score;
                guardarRecord(g.score);
              }
            }
            playRetroSound(audioCtxRef, 'hit', silenciado);
            break;
          }

          // Contabilizar obstáculo esquivado (logros + carga automática de láser contra Jefe)
          if (!ob.counted && ob.x + ob.w < playerX) {
            ob.counted = true;
            if (g.boss) {
              g.boss.autoCharge = (g.boss.autoCharge || 0) + 1;
              if (g.boss.autoCharge >= 4) {
                g.boss.autoCharge = 0;
                g.laserTimer = 16;
                g.boss.hp -= 1;
                g.boss.hitFlash = 14;
                g.popups.push({ x: g.boss.x - 36, y: g.boss.y + 8, life: 36, text: '⚡ CONTRAATAQUE -1!', color: '#22D3EE' });
                if (g.boss.hp <= 0) {
                  const reward = Math.round(240 * (g.boss.wave || 1) * preset.mult);
                  g.distance += reward;
                  g.score = Math.floor(g.distance);
                  g.shield = true;
                  g.bossWave = (g.bossWave || 0) + 1;
                  g.nextBossProgress = (g.runProgress || 0) + preset.bossInterval + g.bossWave * 35;
                  g.obstacles = g.obstacles.filter((o) => o.kind !== 'boss_proj');
                  g.spawnCooldown = 84;
                  g.popups.push({ x: g.boss.x - 60, y: g.boss.y, life: 70, text: `💥 ¡JEFE DERROTADO +${reward}!`, color: '#34D399' });
                  g.boss = null;
                  playRetroSound(audioCtxRef, 'achievement', silenciado);
                }
              }
            }
            if (ob.kind === 'ptero' && isLoggedIn && (!d.jumping || isDuck)) {
              g.pterosDodgedRun = (g.pterosDodgedRun || 0) + 1;
              const { recienDesbloqueados } = evaluarLogrosEnVivo({
                score: g.score,
                uncommittedScore: g.score,
                bonusesRun: g.bonusesRun || 0,
                uncommittedBonuses: g.bonusesRun || 0,
                pterosDodgedRun: g.pterosDodgedRun
              });
              if (recienDesbloqueados.length > 0) {
                mostrarCelebracionLogros(recienDesbloqueados);
              }
            }
          }

          if (ob.x + ob.w < -40) {
            g.obstacles.splice(i, 1);
          }
        }

        // Mover bonificaciones (imán suave + hitbox amplia para recoger huesos amarillos fácil)
        for (let i = g.bonuses.length - 1; i >= 0; i--) {
          const bn = g.bonuses[i];
          bn.x -= g.speed * dt;

          const playerCx = playerX + playerW * 0.5;
          const playerCy = playerY + playerH * 0.5;
          const boneCx = bn.x + bn.w * 0.5;
          const boneCy = bn.y + bn.h * 0.5;
          const dist = Math.hypot(playerCx - boneCx, playerCy - boneCy);
          if (dist < 75) {
            bn.x += (playerCx - boneCx) * 0.22 * dt;
            bn.y += (playerCy - boneCy) * 0.22 * dt;
          }

          const pickupPad = 24;
          if (
            playerX < bn.x + bn.w + pickupPad &&
            playerX + playerW > bn.x - pickupPad &&
            playerY < bn.y + bn.h + pickupPad &&
            playerY + playerH > bn.y - pickupPad
          ) {
            if (bn.kind === 'shield') {
              g.shield = true;
              g.popups.push({ x: bn.x, y: bn.y, life: 42, text: '🛡️ ESCUDO', color: '#38BDF8' });
            } else if (bn.kind === 'coffee') {
              g.doubleTimer = 360;
              g.popups.push({ x: bn.x, y: bn.y, life: 42, text: '⚡ CAFÉ x2!', color: '#F59E0B' });
            } else {
              g.combo = Math.min(5, (g.combo || 0) + 1);
              g.comboTimer = 240;
              const mult = (g.doubleTimer > 0 ? 2 : 1) * g.combo;
              const pts = 25 * mult;
              g.distance += pts;
              g.score = Math.floor(g.distance);
              g.bonusesRun = (g.bonusesRun || 0) + 1;
              setPuntajeUI(g.score);
              g.popups.push({
                x: bn.x,
                y: bn.y,
                life: 38,
                text: mult > 1 ? `+${pts} x${mult}!` : '+25',
                color: g.doubleTimer > 0 ? '#FDE047' : '#F59E0B'
              });

              // Si hay un Boss activo, recoger hueso dispara un rayo láser (doble daño con Café x2)
              if (g.boss) {
                const dmg = g.doubleTimer > 0 ? 2 : 1;
                g.laserTimer = 16;
                g.boss.hp -= dmg;
                g.boss.hitFlash = 16;
                if (dmg > 1 && g.boss.hp > 0) {
                  g.popups.push({ x: g.boss.x - 30, y: g.boss.y + 12, life: 36, text: '⚡ CRÍTICO -2!', color: '#FDE047' });
                }
                if (g.boss.hp <= 0) {
                  const reward = Math.round(240 * (g.boss.wave || 1) * preset.mult);
                  g.distance += reward;
                  g.score = Math.floor(g.distance);
                  g.shield = true;
                  g.bossWave = (g.bossWave || 0) + 1;
                  g.nextBossProgress = (g.runProgress || 0) + preset.bossInterval + g.bossWave * 35;
                  g.obstacles = g.obstacles.filter((o) => o.kind !== 'boss_proj');
                  g.spawnCooldown = 84;
                  g.popups.push({ x: g.boss.x - 60, y: g.boss.y, life: 70, text: `💥 ¡JEFE DERROTADO +${reward}!`, color: '#34D399' });
                  g.boss = null;
                  playRetroSound(audioCtxRef, 'achievement', silenciado);
                }
              }
            }
            playRetroSound(audioCtxRef, 'bonus', silenciado);
            if (isLoggedIn) {
              const { recienDesbloqueados } = evaluarLogrosEnVivo({
                score: g.score,
                uncommittedScore: g.score,
                bonusesRun: g.bonusesRun,
                uncommittedBonuses: g.bonusesRun,
                pterosDodgedRun: g.pterosDodgedRun || 0
              });
              if (recienDesbloqueados.length > 0) {
                mostrarCelebracionLogros(recienDesbloqueados);
              }
            }
            g.bonuses.splice(i, 1);
            continue;
          }

          if (bn.x + bn.w < -20) {
            g.bonuses.splice(i, 1);
          }
        }

        // Popups flotantes +25
        for (let i = g.popups.length - 1; i >= 0; i--) {
          g.popups[i].y -= 0.7 * dt;
          g.popups[i].life -= dt;
          if (g.popups[i].life <= 0) {
            g.popups.splice(i, 1);
          }
        }

        void scale;
      }

      // ================= DIBUJO =================
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Mejora visual: cielo con degradado, resplandor y montañas con paralaje
      const tVis = performance.now() / 1000;
      const cielo = ctx.createLinearGradient(0, 0, 0, groundY);
      if (invertidoNoche) {
        cielo.addColorStop(0, 'rgba(88, 28, 135, 0.55)');
        cielo.addColorStop(1, 'rgba(244, 63, 94, 0.18)');
      } else {
        cielo.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
        cielo.addColorStop(0.7, 'rgba(251, 207, 232, 0.22)');
        cielo.addColorStop(1, 'rgba(253, 186, 116, 0.30)');
      }
      ctx.fillStyle = cielo;
      ctx.fillRect(0, 0, W, groundY);

      const astroX = W - 95;
      const halo = ctx.createRadialGradient(astroX, 42, 2, astroX, 42, 60);
      halo.addColorStop(0, invertidoNoche ? 'rgba(226, 232, 240, 0.40)' : 'rgba(253, 224, 71, 0.55)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(astroX - 62, -20, 124, 124);
      if (!invertidoNoche) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(astroX, 42, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      const desplazamiento = g.status === 'running' ? tVis * 22 : 0;
      [{ capa: 0.5, alto: 46, color: 'rgba(124, 58, 237, 0.20)', paso: 170 }, { capa: 1, alto: 28, color: 'rgba(225, 29, 72, 0.22)', paso: 120 }].forEach((m) => {
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        const off = (desplazamiento * m.capa) % m.paso;
        for (let x = -m.paso; x <= W + m.paso; x += m.paso) {
          ctx.lineTo(x - off + m.paso / 2, groundY - m.alto);
          ctx.lineTo(x - off + m.paso, groundY);
        }
        ctx.lineTo(W, groundY);
        ctx.closePath();
        ctx.fill();
      });

      // Luna y estrellas en ciclo nocturno
      if (invertidoNoche) {
        ctx.fillStyle = mutedLine;
        g.stars.forEach((st) => {
          ctx.fillRect(st.x, st.y, 3, 3);
          ctx.fillRect(st.x - 2, st.y + 1, 7, 1);
        });
        ctx.beginPath();
        ctx.arc(W - 95, 42, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(W - 89, 39, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nubes pixel-art suaves
      ctx.fillStyle = mutedLine;
      g.clouds.forEach((c) => {
        ctx.fillRect(Math.round(c.x), Math.round(c.y), c.w, 6);
        ctx.fillRect(Math.round(c.x + 8), Math.round(c.y - 5), c.w - 16, 5);
      });

      // Suelo y piedritas estilo Chrome Dino
      const sueloGrad = ctx.createLinearGradient(0, groundY, 0, H);
      sueloGrad.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
      sueloGrad.addColorStop(1, 'rgba(124, 58, 237, 0.05)');
      ctx.fillStyle = sueloGrad;
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = mutedLine;
      ctx.fillRect(0, groundY, W, 2);
      g.pebbles.forEach((p) => {
        ctx.fillRect(Math.round(p.x), groundY + p.yOff, p.w * 2, 2);
      });

      const esFondoClaro = (esClaro && !invertidoNoche) || (!esClaro && invertidoNoche);
      const charOutline = esFondoClaro ? '#0F172A' : '#F8FAFC';

      // Bonificaciones / Power-Ups (aro verde esmeralda + etiqueta clara "¡ATRAPAR!")
      g.bonuses.forEach((bn) => {
        const bx = Math.round(bn.x);
        const by = Math.round(bn.y);
        const pulso = 0.5 + 0.5 * Math.sin(tVis * 6 + bn.x * 0.05);

        // Marco/halo verde esmeralda positivo que identifica claramente un Power-Up / Bono
        ctx.save();
        ctx.fillStyle = `rgba(16, 185, 129, ${0.18 + pulso * 0.14})`;
        ctx.fillRect(bx - 5, by - 5, bn.w + 6, bn.h + 8);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(bx - 4, by - 4, bn.w + 4, bn.h + 6);
        ctx.restore();

        let tag = tlRef.current('+PTS');
        let tagColor = esFondoClaro ? '#047857' : '#34D399';

        if (bn.kind === 'shield') {
          tag = tlRef.current('+ESCUDO');
          tagColor = esFondoClaro ? '#0369A1' : '#38BDF8';
          ctx.fillStyle = '#0284C7';
          ctx.fillRect(bx + 2, by + 1, 14, 10);
          ctx.fillRect(bx + 4, by + 11, 10, 3);
          ctx.fillRect(bx + 7, by + 14, 4, 2);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(bx + 4, by + 3, 10, 7);
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(bx + 5, by + 4, 3, 4);
        } else if (bn.kind === 'coffee') {
          tag = '+x2';
          tagColor = esFondoClaro ? '#B45309' : '#FBBF24';
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(bx + 8, by + 1, 5, 6);
          ctx.fillRect(bx + 5, by + 6, 9, 4);
          ctx.fillRect(bx + 7, by + 10, 4, 6);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(bx + 7, by + 7, 5, 2);
        } else {
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(bx + 3, by + 3, 10, 4);
          ctx.fillRect(bx, by + 1, 4, 3);
          ctx.fillRect(bx, by + 6, 4, 3);
          ctx.fillRect(bx + 12, by + 1, 4, 3);
          ctx.fillRect(bx + 12, by + 6, 4, 3);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(bx + 4, by + 4, 8, 1);
        }

        // Etiqueta flotante positiva arriba del Power-Up
        ctx.save();
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = tagColor;
        ctx.fillText(tag, bx + Math.round(bn.w / 2) - 1, by - 7);
        ctx.restore();
      });

      // Obstáculos y proyectiles de Jefes (contorno rojo de peligro + marcador ⚠)
      g.obstacles.forEach((ob) => {
        const ox = Math.round(ob.x);
        const oy = Math.round(ob.y);
        const dangerBorder = esFondoClaro ? '#DC2626' : '#FB7185';
        const cactusFill = esFondoClaro ? '#1E293B' : '#E2E8F0';

        if (ob.kind === 'cactus') {
          // Barra roja de advertencia en la base del suelo
          ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
          ctx.fillRect(ox - 3, groundY - 2, ob.w + 6, 4);
          drawCactus(ctx, ox, groundY, ob.variant, cactusFill, dangerBorder);
        } else if (ob.kind === 'boss_proj') {
          // Estela punteada roja de proyectil hostil
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ox + ob.w, oy + ob.h / 2);
          ctx.lineTo(ox + ob.w + 26, oy + ob.h / 2);
          ctx.stroke();
          ctx.restore();
          drawBossProjectile(ctx, ob, tVis);
        } else {
          // Estela de carril aéreo + Pterodáctilo con borde rojo de peligro
          ctx.save();
          ctx.strokeStyle = ob.oscillate ? 'rgba(245, 158, 11, 0.5)' : 'rgba(244, 63, 94, 0.42)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(ox + ob.w, oy + 11);
          ctx.lineTo(ox + ob.w + 28, oy + 11);
          ctx.stroke();
          ctx.restore();
          const spritePtero = Math.floor(ob.anim) % 2 === 0 ? SPRITE_PTERO_1 : SPRITE_PTERO_2;
          const pteroBody = ob.oscillate ? '#F59E0B' : esFondoClaro ? '#881337' : '#FDA4AF';
          drawPixelMap(ctx, spritePtero, ob.x, ob.y, 3, pteroBody, bg, dangerBorder);
        }

        // Indicador claro de peligro (⚠) sobre obstáculos que hay que esquivar
        if (ox > 30 && ox < W - 16) {
          ctx.save();
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = dangerBorder;
          const warnY = ob.kind === 'cactus' ? groundY - ob.h - 5 : oy - 5;
          ctx.fillText('⚠', ox + Math.round(ob.w / 2), warnY);
          ctx.restore();
        }
      });

      // Personaje (Argos, Dino clásico o Perrito GAM) con alto contraste y anclaje al píxel
      const d = g.dino;
      const isDuck = d.ducking && !d.jumping;
      const activeCostume = disfrazRef.current;
      const activeHat = sombreroRef.current;
      const anchor = getCharacterAnchors(personaje, d, groundY, isDuck);

      // Sombra elíptica centrada debajo del personaje
      const altura = Math.min(1, Math.abs(d.y) / 90);
      ctx.fillStyle = `rgba(15, 23, 42, ${0.28 - altura * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(anchor.bodyX, groundY + 4, 20 * (1 - altura * 0.45), 4 * (1 - altura * 0.4), 0, 0, Math.PI * 2);
      ctx.fill();
      // Polvo pixel-art al correr
      if (g.status === 'running' && !d.jumping) {
        for (let k = 0; k < 3; k++) {
          const fase = (tVis * 3 + k / 3) % 1;
          ctx.fillStyle = `rgba(148, 163, 184, ${0.42 * (1 - fase)})`;
          const sz = fase < 0.5 ? 3 : 2;
          ctx.fillRect(Math.round(d.x + 4 - fase * 20), Math.round(groundY - 4 - fase * 7), sz, sz);
        }
      }

      // Animaciones frescas: ráfaga de polvo al aterrizar + destellos al saltar
      if (!g.fxParts) g.fxParts = [];
      if (g.status === 'running') {
        if (g.prevJumping && !d.jumping) {
          for (let k = 0; k < 10; k++) {
            const dir = k < 5 ? -1 : 1;
            g.fxParts.push({
              x: anchor.bodyX + dir * (2 + (k % 5) * 2),
              y: groundY - 2,
              vx: dir * (0.5 + (k % 5) * 0.35),
              vy: -0.4 - (k % 3) * 0.35,
              life: 1,
              c: k % 2 ? '#E2E8F0' : '#94A3B8'
            });
          }
        }
        if (d.jumping && Math.floor(tVis * 30) % 2 === 0) {
          const spark = ['#F27B91', '#FACC15', '#38BDF8', '#A78BFA'][Math.floor(tVis * 30) % 4 % 4];
          g.fxParts.push({
            x: anchor.bodyX - 6 + (Math.floor(tVis * 100) % 12),
            y: anchor.bodyY + 10,
            vx: -1.1,
            vy: 0.3,
            life: 0.9,
            c: spark,
            star: true
          });
        }
      }
      g.prevJumping = d.jumping;
      if (g.fxParts.length) {
        ctx.save();
        g.fxParts = g.fxParts.filter((p) => p.life > 0);
        g.fxParts.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.star ? 0.02 : 0.05;
          p.life -= p.star ? 0.045 : 0.06;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.c;
          const sz = p.life > 0.5 ? 3 : 2;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
          if (p.star && p.life > 0.5) {
            ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) - 2, 1, 7);
            ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) + 1, 7, 1);
          }
        });
        ctx.restore();
      }

      // Capa trasera del disfraz / estela pegada a la espalda
      drawCosmeticCostumeBack(ctx, activeCostume, anchor, g.distance, tVis);

      if (personaje === 'argos') {
        const spriteArgos = isDuck
          ? SPRITE_ARGOS_DUCK
          : d.jumping
            ? SPRITE_ARGOS_RUN_1
            : d.animFrame === 0
              ? SPRITE_ARGOS_RUN_1
              : SPRITE_ARGOS_RUN_2;
        const spriteH = spriteArgos.length * 3;
        drawArgosSprite(ctx, spriteArgos, d.x, groundY - spriteH + d.y, 3, charOutline);
      } else if (personaje === 'perrito') {
        const spriteDog = isDuck
          ? SPRITE_DOG_DUCK
          : d.jumping
            ? SPRITE_DOG_RUN_1
            : d.animFrame === 0
              ? SPRITE_DOG_RUN_1
              : SPRITE_DOG_RUN_2;
        const spriteH = spriteDog.length * 3;
        const dogColor = esFondoClaro ? '#D97706' : '#FBBF24';
        const dogEye = esFondoClaro ? '#FFFFFF' : '#0F172A';
        drawPixelMap(ctx, spriteDog, d.x, groundY - spriteH + d.y, 3, dogColor, dogEye, charOutline);
      } else {
        let spriteDino = SPRITE_DINO_IDLE;
        if (g.status === 'running') {
          if (isDuck) {
            spriteDino = d.animFrame === 0 ? SPRITE_DINO_DUCK_1 : SPRITE_DINO_DUCK_2;
          } else if (!d.jumping) {
            spriteDino = d.animFrame === 0 ? SPRITE_DINO_RUN_1 : SPRITE_DINO_RUN_2;
          }
        }
        const spriteH = spriteDino.length * 3;
        const dinoColor = esFondoClaro ? '#059669' : '#10B981';
        const dinoEye = esFondoClaro ? '#FFFFFF' : '#022C22';
        drawPixelMap(ctx, spriteDino, d.x, groundY - spriteH + d.y, 3, dinoColor, dinoEye, charOutline);
      }

      // Peto/accesorios frontales del disfraz + sombrero centrado y pegado al cráneo
      drawCosmeticCostumeFront(ctx, activeCostume, anchor, tVis);
      drawCosmeticHat(ctx, activeHat, anchor, tVis);

      // Dibujar Escudo Burbuja y Aura Café x2 centrados en el cuerpo real del personaje
      if (g.shield) {
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(anchor.bodyX, anchor.bodyY, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (g.doubleTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(anchor.bodyX, anchor.bodyY, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dibujar Rayo Láser sobrecargado desde el frente del personaje + Jefe pixel-art
      if (g.boss) {
        const b = g.boss;
        if (g.laserTimer > 0) {
          ctx.save();
          ctx.strokeStyle = g.doubleTimer > 0 ? '#FACC15' : '#22D3EE';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(anchor.headX + 10, anchor.eyesY + 3);
          ctx.lineTo(b.x + 16, b.y + b.h / 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        drawBossEntity(ctx, b, W, groundY, fg, tVis, tlRef.current);
      }

      // Indicadores HUD de Power-Ups y Combo (esquina superior izquierda)
      let hudX = 16;
      ctx.font = 'bold 11px monospace';
      if (g.shield) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(tlRef.current('🛡️ ESCUDO'), hudX, 26);
        hudX += 78;
      }
      if (g.doubleTimer > 0) {
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(`⚡ x2 (${Math.ceil(g.doubleTimer / 60)}s)`, hudX, 26);
        hudX += 78;
      }
      if ((g.combo || 0) > 1) {
        ctx.fillStyle = '#F43F5E';
        ctx.fillText(`🔥 ${tlRef.current('COMBO')} x${g.combo}`, hudX, 26);
      }

      // Popups dinámicos (+25, combos, escudo, boss)
      ctx.font = 'bold 12px monospace';
      g.popups.forEach((pop) => {
        ctx.fillStyle = pop.color || '#F59E0B';
        ctx.fillText(pop.text || '+25', Math.round(pop.x), Math.round(pop.y));
      });

      // Marcador superior derecho estilo Chrome: HI 00000  00000
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'right';
      const hiStr = String(g.highScore).padStart(5, '0');
      const mostrarScore =
        g.flashTimer > 0
          ? Math.floor(g.flashTimer / 6) % 2 === 0
            ? String(g.flashScoreValue).padStart(5, '0')
            : ''
          : String(g.score).padStart(5, '0');

      ctx.fillStyle = mutedLine;
      ctx.fillText(`HI ${hiStr}`, W - 88, 28);
      if (mostrarScore) {
        ctx.fillStyle = fg;
        ctx.fillText(mostrarScore, W - 20, 28);
      }
      ctx.textAlign = 'left';

      // Mensajes superpuestos sobre el canvas
      if (g.status === 'idle') {
        ctx.fillStyle = fg;
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(tlRef.current('Presiona ESPACIO, ↑ o toca la pista para correr'), W / 2, H / 2 - 8);
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillStyle = accent;
        ctx.fillText(tlRef.current('Esquiva cactus y pterodáctilos • Atrapa huesitos dorados (+25)'), W / 2, H / 2 + 14);
        ctx.textAlign = 'left';
      } else if (g.status === 'paused') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(tlRef.current('JUEGO EN PAUSA (P)'), W / 2, H / 2);
        ctx.textAlign = 'left';
      } else if (g.status === 'gameover') {
        ctx.fillStyle = fg;
        ctx.font = 'bold 19px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('G A M E   O V E R', W / 2, H / 2 - 14);
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillStyle = accent;
        ctx.fillText(tlRef.current('Presiona ESPACIO o clic para volver a intentar'), W / 2, H / 2 + 12);
        ctx.textAlign = 'left';
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [compact, esClaro, esMorado, guardarRecord, isLoggedIn, mostrarCelebracionLogros, personaje, silenciado]);

  return (
    <div className="space-y-3 select-none">
      {!isLoggedIn && (
        <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>{tl('Necesitas iniciar sesión para guardar tu récord, puntos y logros.')}</span>
          </span>
          <Link
            to="/acceso"
            className="px-3 py-1.5 rounded-xl bg-[#501228] text-white font-bold hover:bg-[#6E1E3A] transition-colors"
          >
            {tl('Iniciar sesión')}
          </Link>
        </div>
      )}
      {/* Barra de controles superior */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-black/5 dark:bg-white/5 border border-current/10">
            {Object.values(DIFFICULTY_PRESETS).map((modo) => {
              const activo = dificultad === modo.id;
              return (
                <button
                  key={modo.id}
                  type="button"
                  title={tl(modo.desc)}
                  onClick={() => {
                    setDificultad(modo.id);
                    dificultadRef.current = modo.id;
                    try { localStorage.setItem('synodos_argos_difficulty', modo.id); } catch {}
                    if (gameRef.current.status === 'running') {
                      reiniciarPartida();
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    activo
                      ? modo.id === 'pesadilla'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : modo.id === 'veterano'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-[#501228] text-white shadow-xs'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {tl(modo.label)} <span className="opacity-85 font-mono">{modo.badge}</span>
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            <Trophy className="w-3.5 h-3.5" />
            {isLoggedIn ? `${tl('Récord')}: ${String(recordUI).padStart(5, '0')}` : tl('Récord: inicia sesión')}
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25">
            <Award className="w-3.5 h-3.5" />
            {isLoggedIn ? `${tl('Logros')}: ${logrosResumen.desbloqueadosCount}/${logrosResumen.totalCount}` : tl('Logros: bloqueados')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {estadoJuego === 'running' || estadoJuego === 'paused' ? (
            <button
              type="button"
              onClick={alternarPausa}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              {estadoJuego === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{estadoJuego === 'paused' ? tl('Reanudar') : tl('Pausar')}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={reiniciarPartida}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] transition-colors cursor-pointer"
          >
            {estadoJuego === 'gameover' ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{estadoJuego === 'gameover' ? tl('Jugar de nuevo') : estadoJuego === 'running' ? tl('Reiniciar') : tl('Iniciar')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSilenciado((s) => !s)}
            aria-label={silenciado ? tl('Activar sonido') : tl('Silenciar sonido')}
            className="p-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {silenciado ? <VolumeX className="w-4 h-4 opacity-70" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Pista Canvas estilo Chrome Dino */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          saltar();
        }}
        onPointerUp={cortarSalto}
        role="application"
        aria-label={tl('Minijuego arcade estilo Dinosaurio de Chrome')}
        className="relative rounded-2xl overflow-hidden border-2 border-slate-200/90 dark:border-white/15 shadow-sm cursor-pointer touch-none"
      >
        {logroToast && (
          <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#071927]/95 text-cyan-100 border border-cyan-400/60 shadow-lg text-xs font-bold animate-bounce">
            <span className="text-base">{logroToast.icono}</span>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-amber-300">
                {tl('¡Logro desbloqueado!')}
              </span>
              <span>{logroToast.titulo}</span>
            </div>
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={800}
          height={compact ? 200 : 240}
          className="w-full h-auto block"
        />
      </div>

      {/* Guía visual rápida: Peligro vs Power-Ups */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-current/10 text-[11px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
            <span className="inline-block w-2.5 h-2.5 rounded-xs border-2 border-rose-500 bg-rose-500/25" />
            <span>{tl('⚠ Borde Rojo = Peligro (¡Esquiva!)')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="inline-block w-2.5 h-2.5 rounded-xs border-2 border-emerald-500 bg-emerald-500/25" />
            <span>{tl('Marco Verde (+PTS / +ESCUDO / +x2) = Power-Up (¡Atrapa!)')}</span>
          </span>
        </div>
        <span className="text-[11px] font-mono opacity-75">
          {tl('Puntos actuales:')} <strong>{String(puntajeUI).padStart(5, '0')}</strong>
        </span>
      </div>

      {/* Controles táctiles para móvil + guía rápida */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 sm:hidden w-full">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              saltar();
            }}
            onPointerUp={cortarSalto}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold bg-[#501228] text-white active:scale-98"
          >
            <ArrowUp className="w-4 h-4" />
            <span>{tl('Saltar')}</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              setAgachado(true);
            }}
            onPointerUp={() => setAgachado(false)}
            onPointerLeave={() => setAgachado(false)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold border border-slate-300 dark:border-white/20"
          >
            <ArrowDown className="w-4 h-4" />
            <span>{tl('Agacharse')}</span>
          </button>
        </div>

        <p className="text-[11px] opacity-70">
          {tl('Controles:')}{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono">{tl('Espacio')}</kbd> /{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono">↑</kbd> {tl('saltar')} &bull;{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono">↓</kbd> {tl('agacharse / caída rápida')} &bull;{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono">P</kbd> {tl('pausa')}
        </p>
      </div>

      {/* Armario de Sombreros y Disfraces (exclusivo con cuenta) */}
      <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[11px] uppercase tracking-wider opacity-80">
            🎭 {tl('Armario de ARGOS')} {isLoggedIn ? tl('(Desbloqueado)') : tl('(🔒 Exclusivo con cuenta)')}
          </span>
          {!isLoggedIn && (
            <a
              href="#/acceso"
              className="text-[11px] font-bold text-[#F27B91] hover:underline"
            >
              {tl('Inicia sesión o crea tu cuenta gratis →')}
            </a>
          )}
        </div>

        {avisoCuentaArmario && !isLoggedIn && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-400 font-semibold">
            {tl('🔒 Los sombreros y disfraces especiales se desbloquean gratis al iniciar sesión con tu cuenta.')}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] opacity-65 mr-1">{tl('Corredor:')}</span>
          {[
            { id: 'argos', label: '✨ Argos IA' },
            { id: 'perrito', label: '🐕 Perrito GAM' },
            { id: 'dino', label: '🦖 Dino Retro' },
          ].map((corredor) => {
            const active = personaje === corredor.id;
            return (
              <button
                key={corredor.id}
                type="button"
                onClick={() => setPersonaje(corredor.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-700 text-white border-cyan-400/60'
                    : 'border-current/15 hover:border-cyan-400/50'
                }`}
              >
                {tl(corredor.label)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] opacity-65 mr-1">{tl('Sombrero:')}</span>
          {HAT_CATALOG.map((item) => {
            const locked = !item.free && !isLoggedIn;
            const active = sombreroRef.current === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (locked) {
                    setAvisoCuentaArmario(true);
                    return;
                  }
                  setSombrero(item.id);
                  try { localStorage.setItem('synodos_argos_hat', item.id); } catch {}
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#55152D] text-white border-[#F27B91]/60'
                    : locked
                      ? 'opacity-55 border-current/15 hover:opacity-80'
                      : 'border-current/15 hover:border-[#F27B91]/50'
                }`}
              >
                {locked ? `🔒 ${tl(item.label)}` : tl(item.label)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] opacity-65 mr-1">{tl('Disfraz & Estela:')}</span>
          {COSTUME_CATALOG.map((item) => {
            const unlockedByReward = item.free || (item.rewardCode && unlockedRewardCodes.includes(item.rewardCode));
            const needsAccount = !item.free && !isLoggedIn;
            const locked = needsAccount || !unlockedByReward;
            const active = disfrazRef.current === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={canjeandoDisfraz}
                onClick={async () => {
                  if (needsAccount) {
                    setAvisoCuentaArmario(true);
                    return;
                  }
                  if (!unlockedByReward && item.rewardCode) {
                    if (huellitasBalance >= (item.cost || 0) && onRedeemReward) {
                      setAvisoHuellitas('');
                      setCanjeandoDisfraz(true);
                      try {
                        const ok = await onRedeemReward(item.rewardCode);
                        if (ok) {
                          setDisfraz(item.id);
                          try { localStorage.setItem('synodos_argos_costume', item.id); } catch {}
                        }
                      } finally {
                        setCanjeandoDisfraz(false);
                      }
                    } else {
                      setAvisoHuellitas(tl('Te faltan Huellitas para desbloquear este disfraz. ¡Juega para ganar más!'));
                    }
                    return;
                  }
                  setAvisoHuellitas('');
                  setDisfraz(item.id);
                  try { localStorage.setItem('synodos_argos_costume', item.id); } catch {}
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#55152D] text-white border-[#F27B91]/60'
                    : locked
                      ? 'opacity-65 border-current/15 hover:opacity-90'
                      : 'border-current/15 hover:border-[#F27B91]/50'
                }`}
              >
                {locked
                  ? `🔒 ${tl(item.label)}${item.cost ? ` · ${item.cost} 🐾` : ''}`
                  : tl(item.label)}
              </button>
            );
          })}
        </div>
        {avisoHuellitas && (
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
            {avisoHuellitas}
          </p>
        )}
      </div>
    </div>
  );
}

export default MinijuegoDino;
