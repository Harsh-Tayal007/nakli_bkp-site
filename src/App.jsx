import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/context/ToastContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { AppRoutes } from "@/routes/AppRoutes";

function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="nakli-bkp-theme">
      <ToastProvider>
        <SidebarProvider>
          <AppRoutes />
        </SidebarProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
