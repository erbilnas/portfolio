import {
  ATMOSPHERE_CACHE_SECONDS,
  resolveAtmosphere,
} from "../../utils/atmosphere";

export default defineCachedEventHandler(
  async () => resolveAtmosphere(),
  {
    maxAge: ATMOSPHERE_CACHE_SECONDS,
    swr: true,
    name: "api-atmosphere",
    getKey: () => "atmosphere",
  },
);
