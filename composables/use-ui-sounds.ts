import { useSettings } from "~/composables/settings";
import { playUiSound, type UiSoundName } from "~/utils/ui-sounds";

export const useUiSounds = () => {
  const settings = useSettings();

  const play = (name: UiSoundName) => {
    if (!settings.uiSounds.value) return;
    void playUiSound(name, true);
  };

  return {
    playClick: () => play("click"),
    playTheme: () => play("theme"),
    playPalette: () => play("palette"),
    playKey: () => play("key"),
    playUnlock: () => play("unlock"),
  };
};
