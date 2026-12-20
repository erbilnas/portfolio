export const useNavbarMobile = () => {
  const mobileMenuOpen = ref(false);

  const toggleMobileMenu = () => {
    mobileMenuOpen.value = !mobileMenuOpen.value;
  };

  const closeMobileMenu = () => {
    mobileMenuOpen.value = false;
  };

  const handleNavItemClick = (action: () => void) => {
    action();
    closeMobileMenu();
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && mobileMenuOpen.value) {
      closeMobileMenu();
    }
  };

  let desktopMq: MediaQueryList | null = null;
  const onDesktopChange = () => {
    if (desktopMq?.matches) closeMobileMenu();
  };

  // Prevent body scroll when mobile menu is open
  watch(mobileMenuOpen, (isOpen) => {
    if (process.client) {
      if (isOpen) {
        document.body.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
      }
    }
  });

  onMounted(() => {
    window.addEventListener("keydown", onKeydown);
    desktopMq = window.matchMedia("(min-width: 768px)");
    desktopMq.addEventListener("change", onDesktopChange);
  });

  // Reset body overflow on unmount
  onUnmounted(() => {
    if (process.client) {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeydown);
      desktopMq?.removeEventListener("change", onDesktopChange);
    }
  });

  return {
    mobileMenuOpen,
    toggleMobileMenu,
    closeMobileMenu,
    handleNavItemClick,
  };
};
