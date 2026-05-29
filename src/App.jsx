import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/context/ToastContext";
import { SidebarProvider } from "@/context/SidebarContext";
import { AppRoutes } from "@/routes/AppRoutes";

function App() {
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
