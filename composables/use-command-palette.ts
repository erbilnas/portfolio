export const useCommandPalette = () => {
  const open = useState("command-palette-open", () => false);

  const openCommandPalette = () => {
    open.value = true;
  };

  const closeCommandPalette = () => {
    open.value = false;
  };

  const toggleCommandPalette = () => {
    if (open.value) {
      open.value = false;
      return;
    }
    openCommandPalette();
  };

  return {
    open,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
  };
};
