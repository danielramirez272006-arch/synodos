import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../shared/services/api-client';
import { cargarTraducciones, cargarLiterales, IDIOMAS_SOPORTADOS, TRADUCCIONES_ES } from '../data/traducciones';
import { useA11yAnnouncer } from '../shared/hooks/use-a11y-announcer';

const CLAVE_IDIOMA = 'sn_language';
const IdiomaContext = createContext(null);

function leerIdiomaInicial() {
  if (typeof window === 'undefined') return 'es';
  const codigos = IDIOMAS_SOPORTADOS.map((i) => i.codigo);
  try {
    const guardado = window.localStorage.getItem(CLAVE_IDIOMA);
    if (guardado && codigos.includes(guardado)) {
      return guardado;
    }
    const navLang = (window.navigator?.language || 'es').slice(0, 2).toLowerCase();
    if (codigos.includes(navLang)) {
      return navLang;
    }
  } catch {
    /* ignorar si storage no está disponible */
  }
  return 'es';
}

function obtenerPorRuta(obj, ruta) {
  if (!obj || !ruta) return undefined;
  return String(ruta)
    .split('.')
    .reduce((acc, parte) => (acc && acc[parte] !== undefined ? acc[parte] : undefined), obj);
}

function indexarTextos(espanol, traducido, ruta = '', indice = new Map()) {
  if (typeof espanol === 'string') {
    const valor = ruta.split('.').reduce((acc, parte) => acc?.[parte], traducido);
    const claveEs = espanol.replace(/\s+/g, ' ').trim();
    if (typeof valor === 'string' && claveEs && !indice.has(claveEs)) indice.set(claveEs, valor);
    return indice;
  }
  if (!espanol || typeof espanol !== 'object') return indice;
  for (const [clave, valor] of Object.entries(espanol)) {
    indexarTextos(valor, traducido, ruta ? `${ruta}.${clave}` : clave, indice);
  }
  return indice;
}

export function IdiomaProvider({ children }) {
  const [idioma, setIdiomaState] = useState(leerIdiomaInicial);
  const [idiomas, setIdiomas] = useState(IDIOMAS_SOPORTADOS);
  const [diccionariosLocales, setDiccionariosLocales] = useState({ es: TRADUCCIONES_ES });
  const [literalesLocales, setLiteralesLocales] = useState({});
  const [diccionariosBackend, setDiccionariosBackend] = useState({});
  const [backendConectado, setBackendConectado] = useState(false);
  const solicitandoRef = useRef(new Set());
  const { anunciar } = useA11yAnnouncer();

  // Sincronizar catálogo de los 10 idiomas desde /api/i18n/languages del backend (silencioso si backend está offline)
  useEffect(() => {
    let activo = true;
    api
      .get('/i18n/languages', { silent: true })
      .then((res) => {
        if (!activo || !Array.isArray(res?.languages)) return;
        const fusion = res.languages.map((beLang) => {
          const localMeta = IDIOMAS_SOPORTADOS.find((i) => i.codigo === beLang.code);
          return {
            codigo: beLang.code,
            corto: localMeta?.corto || beLang.code.toUpperCase(),
            nombreNativo: localMeta?.nombreNativo || beLang.nativeName || beLang.name,
            region: beLang.nativeName || localMeta?.region || beLang.name,
            ttsLang: localMeta?.ttsLang || beLang.code,
            flag: beLang.flag || ''
          };
        });
        if (fusion.length >= 1) {
          setIdiomas(fusion);
          setBackendConectado(true);
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, []);

  // Cargar del paquete solo el idioma activo; español queda disponible como respaldo local.
  useEffect(() => {
    if (diccionariosLocales[idioma]) return undefined;
    let activo = true;
    cargarTraducciones(idioma)
      .then((dictionary) => {
        if (activo) {
          setDiccionariosLocales((prev) => ({ ...prev, [idioma]: dictionary }));
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [idioma, diccionariosLocales]);

  // Cargar las traducciones literales (tl) solo del idioma activo.
  useEffect(() => {
    if (idioma === 'es' || literalesLocales[idioma]) return undefined;
    let activo = true;
    cargarLiterales(idioma)
      .then((mapa) => {
        if (activo) {
          setLiteralesLocales((prev) => ({ ...prev, [idioma]: mapa }));
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [idioma, literalesLocales]);

  // Sincronizar diccionario del idioma activo desde /api/i18n/translations/:lang
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = idioma;
      document.documentElement.dataset.idioma = idioma;
    }
    api.setLanguage(idioma);
    try {
      window.localStorage.setItem(CLAVE_IDIOMA, idioma);
    } catch {
      /* sin persistencia */
    }

    if (diccionariosBackend[idioma] || solicitandoRef.current.has(idioma)) {
      return;
    }

    solicitandoRef.current.add(idioma);
    let activo = true;
    api
      .get(`/i18n/translations/${idioma}`, { silent: true })
      .then((res) => {
        if (!activo || !res?.dictionary) return;
        setDiccionariosBackend((prev) => ({
          ...prev,
          [idioma]: res.dictionary
        }));
        setBackendConectado(true);
      })
      .catch(() => {})
      .finally(() => {
        solicitandoRef.current.delete(idioma);
      });

    return () => {
      activo = false;
    };
  }, [idioma, diccionariosBackend]);

  const codigosValidos = useMemo(() => idiomas.map((i) => i.codigo), [idiomas]);
  const indiceTextos = useMemo(
    () => indexarTextos(TRADUCCIONES_ES, diccionariosLocales[idioma] || TRADUCCIONES_ES),
    [idioma, diccionariosLocales]
  );

  const tl = useCallback((texto) => {
    const literal = String(texto ?? '').replace(/\s+/g, ' ').trim();
    return literalesLocales[idioma]?.[literal] || indiceTextos.get(literal) || literal;
  }, [idioma, indiceTextos, literalesLocales]);

  const cambiarIdioma = useCallback(
    (nuevoCodigo) => {
      if (!codigosValidos.includes(nuevoCodigo) || nuevoCodigo === idioma) return;
      setIdiomaState(nuevoCodigo);
      const aviso =
        `Language: ${nuevoCodigo}`;
      anunciar(aviso, 'polite');
    },
    [codigosValidos, idioma, anunciar]
  );

  const t = useCallback(
    (clave, fallbackOVars = '', varsOpcionales = null) => {
      const esObjetoVars =
        fallbackOVars && typeof fallbackOVars === 'object' && !Array.isArray(fallbackOVars);
      const fallback = esObjetoVars ? '' : fallbackOVars;
      const vars = esObjetoVars ? fallbackOVars : varsOpcionales;

      let texto;
      if (String(clave).startsWith('backend.')) {
        const rutaBackend = String(clave).slice(8);
        texto =
          obtenerPorRuta(diccionariosBackend[idioma], rutaBackend) ??
          obtenerPorRuta(diccionariosBackend.es, rutaBackend);
      }

      if (texto === undefined) {
        const enIdioma = obtenerPorRuta(diccionariosLocales[idioma], clave);
        if (enIdioma !== undefined) {
          texto = enIdioma;
        } else {
          const enEspanol = obtenerPorRuta(TRADUCCIONES_ES, clave);
          texto = enEspanol !== undefined ? enEspanol : fallback || clave;
        }
      }

      if (typeof texto === 'string' && vars && typeof vars === 'object') {
        return texto.replace(/\{(\w+)\}/g, (_, k) =>
          vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
        );
      }
      return texto;
    },
    [idioma, diccionariosBackend, diccionariosLocales]
  );

  const idiomaActual = useMemo(
    () => idiomas.find((i) => i.codigo === idioma) || idiomas[0] || IDIOMAS_SOPORTADOS[0],
    [idiomas, idioma]
  );

  const valor = useMemo(
    () => ({
      idioma,
      idiomaActual,
      idiomas,
      backendConectado,
      diccionarioBackend: diccionariosBackend[idioma] || {},
      setIdioma: cambiarIdioma,
      t,
      tl
    }),
    [idioma, idiomaActual, idiomas, backendConectado, diccionariosBackend, cambiarIdioma, t, tl]
  );

  return <IdiomaContext.Provider value={valor}>{children}</IdiomaContext.Provider>;
}

export function useIdioma() {
  const ctx = useContext(IdiomaContext);
  if (!ctx) {
    throw new Error('useIdioma debe usarse dentro de <IdiomaProvider>');
  }
  return ctx;
}
