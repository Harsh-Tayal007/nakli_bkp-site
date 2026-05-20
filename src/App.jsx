import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";

function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-6">
      <h1 className="text-5xl font-heading text-primary">NAKLI BKP</h1>
      <p className="text-xl text-muted-foreground max-w-xl">
        The definitive community archive.
      </p>
      <div className="flex gap-4">
        <button className="px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-lg shadow-lg hover:bg-accent transition-colors">
          Explore Archive
        </button>
        <button className="px-6 py-3 bg-card border border-border text-card-foreground font-semibold rounded-lg shadow hover:bg-muted transition-colors">
          Admin Login
        </button>
      </div>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="nakli-bkp-theme">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
