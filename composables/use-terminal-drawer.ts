export const useTerminalDrawer = () => {
  const open = useState("terminal-drawer-open", () => false);

  const openTerminalDrawer = () => {
    open.value = true;
  };

  const closeTerminalDrawer = () => {
    open.value = false;
  };

  const toggleTerminalDrawer = () => {
    open.value = !open.value;
  };

  return {
    open,
    openTerminalDrawer,
    closeTerminalDrawer,
    toggleTerminalDrawer,
  };
};
