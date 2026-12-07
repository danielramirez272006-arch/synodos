import { api } from './api-client';

const LEGACY_LOCAL_OWNER_PLACES_KEY = 'synodos_owner_places_v1';

function getCurrentOwnerScopeKey() {
  try {
    const token = api.getAccessToken?.();
    if (token && token.includes('.')) {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const id = payload?.sub || payload?.userId || payload?.id || payload?.email;
      if (id) return String(id).toLowerCase();
    }
  } catch {
    // Ignorar error decodificando token
  }
  try {
    for (const k of ['synodos_usuario', 'gotox_usuario', 'user']) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const id = parsed?.id || parsed?.userId || parsed?.correo || parsed?.email;
      if (id) return String(id).toLowerCase();
    }
  } catch {
    // Ignorar error leyendo usuario local
  }
  return 'anon';
}

function getScopedStorageKey() {
  return `${LEGACY_LOCAL_OWNER_PLACES_KEY}_${getCurrentOwnerScopeKey()}`;
}

function leerLocalOwnerPlaces() {
  try {
    const raw = localStorage.getItem(getScopedStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function guardarLocalOwnerPlaces(lista) {
  try {
    localStorage.removeItem(LEGACY_LOCAL_OWNER_PLACES_KEY);
    localStorage.setItem(getScopedStorageKey(), JSON.stringify(Array.isArray(lista) ? lista : []));
  } catch {
    // Ignorar error de cuota
  }
}

export const ownerPlacesService = {
  async getMyPlaces() {
    if (!api.getAccessToken?.()) {
      return [];
    }
    try {
      const data = await api.get('/places/owner/my-places', { silent: true });
      const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
      guardarLocalOwnerPlaces(list);
      return list;
    } catch {
      return leerLocalOwnerPlaces();
    }
  },

  async createPlace(payload) {
    try {
      const created = await api.post('/places/owner/my-places', payload);
      const actual = leerLocalOwnerPlaces();
      guardarLocalOwnerPlaces([created, ...actual]);
      return created;
    } catch (err) {
      // Respaldo local si no hay conexión o sesión aún en transición
      const localItem = {
        id: `own_loc_${Date.now()}`,
        name: payload.name,
        category: payload.category,
        district: payload.district,
        address: payload.address,
        phone: payload.phone,
        schedule_info: payload.schedule_info,
        price_level: payload.price_level || '$$',
        owner_status: 'verified',
        attributes_metadata: {
          petFriendly: payload.pet_friendly || 'si',
          decibelios: Number(payload.decibelios) || 52,
          descripcion: payload.descripcion || '',
          menuPet: payload.menu_pet || ''
        },
        owner_photos: (payload.photos || []).map((url, idx) => ({
          id: `loc_pht_${Date.now()}_${idx}`,
          photo_url: url,
          status: 'approved',
          provider: 'owner_upload'
        })),
        photo_url: payload.photos?.[0] || null,
        _errNote: err?.message
      };
      const actual = leerLocalOwnerPlaces();
      guardarLocalOwnerPlaces([localItem, ...actual]);
      return localItem;
    }
  },

  async updatePlace(placeId, updates) {
    try {
      const updated = await api.patch(`/places/owner/my-places/${encodeURIComponent(placeId)}`, updates);
      const actual = leerLocalOwnerPlaces().map((p) => (p.id === placeId ? { ...p, ...updated } : p));
      guardarLocalOwnerPlaces(actual);
      return updated;
    } catch {
      const actual = leerLocalOwnerPlaces().map((p) => {
        if (p.id !== placeId) return p;
        return {
          ...p,
          ...updates,
          attributes_metadata: {
            ...(p.attributes_metadata || {}),
            ...(updates.pet_friendly !== undefined ? { petFriendly: updates.pet_friendly } : {}),
            ...(updates.decibelios !== undefined ? { decibelios: updates.decibelios } : {}),
            ...(updates.descripcion !== undefined ? { descripcion: updates.descripcion } : {}),
            ...(updates.menu_pet !== undefined ? { menuPet: updates.menu_pet } : {}),
            ...(updates.promo_pet !== undefined ? { promoPet: updates.promo_pet } : {}),
            ...(updates.is_open !== undefined ? { isOpen: updates.is_open } : {}),
            ...(updates.aforo_actual !== undefined ? { aforoActual: updates.aforo_actual } : {}),
            ...(updates.aforo_max !== undefined ? { aforoMax: updates.aforo_max } : {}),
            ...(Array.isArray(updates.amenidades) ? { amenidades: updates.amenidades } : {})
          }
        };
      });
      guardarLocalOwnerPlaces(actual);
      return actual.find((p) => p.id === placeId) || null;
    }
  },

  async addPhotos(placeId, photos = [], caption = 'Foto del propietario') {
    try {
      const res = await api.post(`/places/owner/my-places/${encodeURIComponent(placeId)}/photos`, {
        photos,
        caption
      });
      return res?.added || [];
    } catch {
      const added = photos.map((url, idx) => ({
        id: `loc_pht_${Date.now()}_${idx}`,
        photo_url: url,
        status: 'approved',
        provider: 'owner_upload'
      }));
      const actual = leerLocalOwnerPlaces().map((p) => {
        if (p.id !== placeId) return p;
        return {
          ...p,
          photo_url: p.photo_url || photos[0] || null,
          owner_photos: [...added, ...(p.owner_photos || [])]
        };
      });
      guardarLocalOwnerPlaces(actual);
      return added;
    }
  },

  async removePhoto(placeId, photoId) {
    try {
      await api.delete(`/places/owner/my-places/${encodeURIComponent(placeId)}/photos/${encodeURIComponent(photoId)}`);
    } catch {
      // Fallback local
    }
    const actual = leerLocalOwnerPlaces().map((p) => {
      if (p.id !== placeId) return p;
      const filtered = (p.owner_photos || []).filter((ph) => ph.id !== photoId);
      return {
        ...p,
        owner_photos: filtered,
        photo_url: filtered[0]?.photo_url || null
      };
    });
    guardarLocalOwnerPlaces(actual);
    return true;
  },

  async setCoverPhoto(placeId, photoId) {
    try {
      await api.patch(`/places/owner/my-places/${encodeURIComponent(placeId)}/photos/${encodeURIComponent(photoId)}/cover`);
    } catch {
      // Fallback local
    }
    const actual = leerLocalOwnerPlaces().map((p) => {
      if (p.id !== placeId) return p;
      const reordered = [...(p.owner_photos || [])].sort((a, b) => (a.id === photoId ? -1 : b.id === photoId ? 1 : 0));
      return {
        ...p,
        owner_photos: reordered.map((ph, i) => ({ ...ph, is_cover: i === 0 ? 1 : 0 })),
        photo_url: reordered[0]?.photo_url || p.photo_url
      };
    });
    guardarLocalOwnerPlaces(actual);
    return true;
  }
};
