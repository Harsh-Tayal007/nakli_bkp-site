import { useEffect } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/context/ToastContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { AppRoutes } from "@/routes/AppRoutes";

function App() {
  // Unified global keyboard listener for "/" search shortcut
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "/" && !e.target.matches("input,textarea,[contenteditable]")) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("trigger-search-modal"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <ThemeProvider defaultTheme="dark" storageKey="hailbantai-theme">
      <ToastProvider>
        <SidebarProvider>
          <AppRoutes />
        </SidebarProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
