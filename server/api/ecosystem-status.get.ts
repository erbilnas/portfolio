import {
  ECOSYSTEM_STATUS_CACHE_CONTROL,
  getCachedEcosystemStatus,
} from "../utils/ecosystem-status";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", ECOSYSTEM_STATUS_CACHE_CONTROL);
  return getCachedEcosystemStatus();
});
