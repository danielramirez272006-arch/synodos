import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useA11yAnnouncer } from '../shared/hooks/use-a11y-announcer';
import { IDIOMAS_SOPORTADOS } from '../data/traducciones';
import { api } from '../shared/services/api-client';

const CLAVE_A11Y = 'synodos_accesibilidad_v1';

const PREFS_DEFECTO = {
  escalaTexto: 'normal', // 'normal' | 'grande' | 'extra'
  altoContraste: false,
  lecturaFacil: false,
  reducirMovimiento: false,
  resaltarEnlaces: false,
  guiaLectura: false,
  cursorGrande: false,
  filtroColor: 'normal' // 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'grayscale'
};

const ESCALAS_PX = {
  normal: '16px',
  grande: '18.5px',
  extra: '20.5px'
};

const AccesibilidadContext = createContext(null);

function leerPrefsIniciales() {
  if (typeof window === 'undefined') return PREFS_DEFECTO;
  const reduceSistema =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = window.localStorage.getItem(CLAVE_A11Y);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...PREFS_DEFECTO,
        ...parsed,
        escalaTexto: ['normal', 'grande', 'extra'].includes(parsed?.escalaTexto)
          ? parsed.escalaTexto
          : 'normal',
        filtroColor: ['normal', 'protanopia', 'deuteranopia', 'tritanopia', 'grayscale'].includes(parsed?.filtroColor)
          ? parsed.filtroColor
          : 'normal'
      };
    }
  } catch {
    /* ignorar */
  }
  return {
    ...PREFS_DEFECTO,
    reducirMovimiento: reduceSistema
  };
}

export function AccesibilidadProvider({ children }) {
  const [prefs, setPrefs] = useState(leerPrefsIniciales);
  const [leyendoVoz, setLeyendoVoz] = useState(false);
  const { anunciar } = useA11yAnnouncer();
  const syncedOnceRef = useRef(false);

  // Sincronización silenciosa con la bóveda del usuario si tiene sesión activa
  useEffect(() => {
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('gotox_token') : null;
    if (!token) return undefined;
    let active = true;
    api.get('/auth/accessibility', { silent: true })
      .then((res) => {
        if (!active) return;
        const remote = res?.accessibility;
        if (remote && typeof remote === 'object') {
          setPrefs((prev) => ({ ...prev, ...remote }));
        }
        syncedOnceRef.current = true;
      })
      .catch(() => { syncedOnceRef.current = true; });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const raiz = document.documentElement;
    raiz.style.fontSize = ESCALAS_PX[prefs.escalaTexto] || '16px';
    raiz.dataset.a11yScale = prefs.escalaTexto;
    raiz.dataset.a11yContrast = prefs.altoContraste ? 'high' : 'normal';
    raiz.dataset.a11yDyslexic = prefs.lecturaFacil ? 'true' : 'false';
    raiz.dataset.a11yMotion = prefs.reducirMovimiento ? 'reduced' : 'normal';
    raiz.dataset.a11yLinks = prefs.resaltarEnlaces ? 'true' : 'false';
    raiz.dataset.a11yRuler = prefs.guiaLectura ? 'true' : 'false';
    raiz.dataset.a11yCursor = prefs.cursorGrande ? 'large' : 'normal';
    raiz.dataset.a11yColor = prefs.filtroColor || 'normal';

    try {
      window.localStorage.setItem(CLAVE_A11Y, JSON.stringify(prefs));
    } catch {
      /* sin persistencia */
    }

    const token = window.localStorage.getItem('gotox_token');
    if (token && syncedOnceRef.current) {
      const timer = window.setTimeout(() => {
        api.patch('/auth/accessibility', prefs, { silent: true }).catch(() => {});
      }, 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [prefs]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const actualizarPref = useCallback(
    (campo, valor, etiquetaAnuncio = '') => {
      setPrefs((prev) => ({ ...prev, [campo]: valor }));
      if (etiquetaAnuncio) {
        anunciar(etiquetaAnuncio, 'polite');
      }
    },
    [anunciar]
  );

  const restablecer = useCallback(
    (mensajeAnuncio = 'Ajustes de accesibilidad restablecidos') => {
      setPrefs(PREFS_DEFECTO);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setLeyendoVoz(false);
      anunciar(mensajeAnuncio, 'polite');
    },
    [anunciar]
  );

  const detenerLecturaVoz = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLeyendoVoz(false);
  }, []);

  const alternarLecturaVoz = useCallback(
    (idiomaCodigo = 'es') => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        anunciar('Tu navegador no soporta síntesis de voz.', 'assertive');
        return;
      }

      if (leyendoVoz) {
        detenerLecturaVoz();
        return;
      }

      const mainEl = document.getElementById('contenido-principal') || document.querySelector('main');
      const bloques = mainEl
        ? Array.from(mainEl.querySelectorAll('h1, h2, h3, p')).slice(0, 8)
        : [];
      const texto = bloques
        .map((el) => el.textContent?.trim())
        .filter(Boolean)
        .join('. ')
        .slice(0, 900);

      if (!texto) return;

      window.speechSynthesis.cancel();
      const langMeta = IDIOMAS_SOPORTADOS.find((i) => i.codigo === idiomaCodigo);
      const utterance = new SpeechSynthesisUtterance(texto);
      utterance.lang = langMeta?.ttsLang || 'es-CR';
      utterance.rate = 0.96;
      utterance.onend = () => setLeyendoVoz(false);
      utterance.onerror = () => setLeyendoVoz(false);
      setLeyendoVoz(true);
      window.speechSynthesis.speak(utterance);
    },
    [leyendoVoz, detenerLecturaVoz, anunciar]
  );

  const hayAjustesActivos = useMemo(
    () =>
      prefs.escalaTexto !== 'normal' ||
      prefs.altoContraste ||
      prefs.lecturaFacil ||
      prefs.reducirMovimiento ||
      prefs.resaltarEnlaces ||
      prefs.guiaLectura ||
      prefs.cursorGrande ||
      (prefs.filtroColor && prefs.filtroColor !== 'normal'),
    [prefs]
  );

  const valor = useMemo(
    () => ({
      prefs,
      leyendoVoz,
      hayAjustesActivos,
      soportaVoz: typeof window !== 'undefined' && 'speechSynthesis' in window,
      setEscalaTexto: (escala, aviso) => actualizarPref('escalaTexto', escala, aviso),
      toggleAltoContraste: (aviso) => actualizarPref('altoContraste', !prefs.altoContraste, aviso),
      toggleLecturaFacil: (aviso) => actualizarPref('lecturaFacil', !prefs.lecturaFacil, aviso),
      toggleReducirMovimiento: (aviso) =>
        actualizarPref('reducirMovimiento', !prefs.reducirMovimiento, aviso),
      toggleResaltarEnlaces: (aviso) =>
        actualizarPref('resaltarEnlaces', !prefs.resaltarEnlaces, aviso),
      toggleGuiaLectura: (aviso) =>
        actualizarPref('guiaLectura', !prefs.guiaLectura, aviso),
      toggleCursorGrande: (aviso) =>
        actualizarPref('cursorGrande', !prefs.cursorGrande, aviso),
      setFiltroColor: (filtro, aviso) => actualizarPref('filtroColor', filtro, aviso),
      aplicarPerfil: (perfilPrefs, aviso) => {
        setPrefs((prev) => ({ ...prev, ...perfilPrefs }));
        if (aviso) anunciar(aviso, 'polite');
      },
      anunciar,
      alternarLecturaVoz,
      detenerLecturaVoz,
      restablecer
    }),
    [
      prefs,
      leyendoVoz,
      hayAjustesActivos,
      actualizarPref,
      anunciar,
      alternarLecturaVoz,
      detenerLecturaVoz,
      restablecer
    ]
  );

  return <AccesibilidadContext.Provider value={valor}>{children}</AccesibilidadContext.Provider>;
}

export function useAccesibilidad() {
  const ctx = useContext(AccesibilidadContext);
  if (!ctx) {
    throw new Error('useAccesibilidad debe usarse dentro de <AccesibilidadProvider>');
  }
  return ctx;
}
