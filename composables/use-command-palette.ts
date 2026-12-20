export const useCommandPalette = () => {
  const open = useState("command-palette-open", () => false);

  const openCommandPalette = () => {
    open.value = true;
  };

  const closeCommandPalette = () => {
    open.value = false;
  };

  const toggleCommandPalette = () => {
    open.value = !open.value;
  };

  return {
    open,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
  };
};
