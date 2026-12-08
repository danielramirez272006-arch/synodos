const a11yService = require('./a11y-service');
const { success, created, badRequest } = require('../../shared/utils/http-response');

class AccessibilityController {
  async getFlatRoute(req, res, next) {
    try {
      const { lat, lng } = req.query;
      const data = await a11yService.getFlatRoutes(lat, lng);
      return success(res, data);
    } catch (err) {
      next(err);
    }
  }

  async getSensoryPlaces(req, res, next) {
    try {
      const places = await a11yService.getSensoryPlaces();
      return success(res, places);
    } catch (err) {
      next(err);
    }
  }

  async reportBarrier(req, res, next) {
    try {
      const { place_id, lat, lng, barrier_type, description, photo_url } = req.body || {};
      const latitude = Number(lat);
      const longitude = Number(lng);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        return badRequest(res, 'lat y lng deben ser coordenadas válidas.');
      }
      if (!description || String(description).trim().length < 5 || String(description).length > 500) {
        return badRequest(res, 'description debe tener entre 5 y 500 caracteres.');
      }
      if (photo_url && !/^https:\/\//i.test(String(photo_url))) {
        return badRequest(res, 'photo_url debe usar HTTPS.');
      }

      const result = await a11yService.reportBarrier({
        place_id,
        reporter_user_id: req.user?.id,
        lat: latitude,
        lng: longitude,
        barrier_type,
        description,
        photo_url,
      });
      return created(res, result);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AccessibilityController();

