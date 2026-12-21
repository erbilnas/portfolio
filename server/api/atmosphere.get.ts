import {
  ATMOSPHERE_CACHE_SECONDS,
  resolveAtmosphere,
} from "../../utils/atmosphere";
import { atmosphereCacheKey } from "../../utils/visitor-place";
import { resolveVisitorPlace } from "../utils/visitor-place";

const cachedAtmosphere = defineCachedFunction(
  async (latitude: number, longitude: number) =>
    resolveAtmosphere({
      place: { latitude, longitude },
    }),
  {
    maxAge: ATMOSPHERE_CACHE_SECONDS,
    swr: true,
    name: "api-atmosphere-place",
    getKey: (latitude: number, longitude: number) =>
      atmosphereCacheKey(latitude, longitude),
  },
);

export default defineEventHandler(async (event) => {
  const place = await resolveVisitorPlace(event);
  const snapshot = await cachedAtmosphere(place.latitude, place.longitude);
  return place.location
    ? { ...snapshot, location: place.location }
    : snapshot;
});
