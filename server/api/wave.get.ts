import { nitroWaveStorage, readWaveCount } from "../utils/wave";

export default defineEventHandler(async () => {
  const count = await readWaveCount(nitroWaveStorage());
  return { count };
});
