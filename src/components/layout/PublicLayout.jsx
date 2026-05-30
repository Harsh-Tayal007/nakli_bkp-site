import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, User, Settings, LayoutDashboard, ShieldAlert, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/useAuthStore";

export function PublicLayout() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, logout } = useAuthStore();
  const dropdownRef = useRef(null);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin" || profile?.role === "moderator";

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    setDropdownOpen(false);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 flex flex-col">
      <header 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled ? "bg-background/80 backdrop-blur-md border-b border-border shadow-sm py-3" : "bg-transparent py-5"
        }`}
      >
        <div className="container mx-auto px-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-full overflow-hidden border border-border group-hover:border-primary/50 transition-colors">
              <img src="/logo.png" alt="HailBantai Logo" className="w-full h-full object-cover" />
            </div>
            <span className="text-2xl font-heading font-black tracking-tight text-foreground">
              <span className="text-primary font-black">H</span>ail<span className="text-primary font-black">B</span>antai
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            <Link 
              to="/archive"
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location.pathname === "/archive" ? "text-primary" : "text-muted-foreground"
              }`}
            >
              Explore Archive
            </Link>
            <Link 
              to="/leaderboard"
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location.pathname === "/leaderboard" ? "text-primary" : "text-muted-foreground"
              }`}
            >
              Leaderboard
            </Link>
            <Link 
              to="/gallery"
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location.pathname === "/gallery" ? "text-primary" : "text-muted-foreground"
              }`}
            >
              Gallery
            </Link>
            <Link 
              to="/wall"
              className={`text-sm font-medium transition-colors hover:text-primary ${
                location.pathname === "/wall" ? "text-primary" : "text-muted-foreground"
              }`}
            >
              Fan Wall
            </Link>
            
            {user && (
              <>
                <Link 
                  to="/hub"
                  className={`text-sm font-medium transition-colors hover:text-primary ${
                    location.pathname === "/hub" ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  Artist Hub
                </Link>
                <Link 
                  to="/quiz"
                  className={`text-sm font-medium transition-colors hover:text-primary ${
                    location.pathname === "/quiz" ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  Quiz
                </Link>
                <Button asChild variant="default" className="shadow-lg shadow-primary/20">
                  <Link to="/quiz">Are you NAKLI?</Link>
                </Button>
              </>
            )}

            {user && (
              <Link to={`/profile/${profile?.username}`} className="flex items-center gap-1.5 px-3 py-1 bg-orange-500/10 border border-orange-500/20 hover:border-orange-500/40 text-orange-500 rounded-full font-black text-sm select-none transition-colors" title={`${profile?.streak_days || 0} Day Login Streak`}>
                <span className="animate-flame">🔥</span>
                <span>{profile?.streak_days || 0}</span>
              </Link>
            )}

            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button 
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 p-1 pr-3 bg-muted/30 border border-border rounded-full hover:bg-muted transition-colors"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-border">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="text-sm font-semibold max-w-[100px] truncate">{profile?.username || user.name}</span>
                </button>

                <AnimatePresence>
                  {dropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-64 bg-card/90 backdrop-blur-xl border border-border rounded-2xl shadow-2xl p-2 z-50 origin-top-right"
                    >
                      <div className="px-3 py-3 border-b border-border mb-2 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden border border-border shrink-0">
                          {profile?.avatar_url ? (
                            <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                              {user.name?.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{profile?.username || user.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Link 
                          to={`/profile/${profile?.username}`} 
                          onClick={() => setDropdownOpen(false)}
                          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-colors"
                        >
                          <User className="h-4 w-4" /> View Profile
                        </Link>
                        <Link 
                          to="/dashboard" 
                          onClick={() => setDropdownOpen(false)}
                          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-colors"
                        >
                          <LayoutDashboard className="h-4 w-4" /> Dashboard
                        </Link>
                        <Link 
                          to="/dashboard/settings" 
                          onClick={() => setDropdownOpen(false)}
                          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-colors"
                        >
                          <Settings className="h-4 w-4" /> Settings
                        </Link>

                        {isAdmin && (
                          <>
                            <div className="h-px bg-border my-2" />
                            <a 
                              href="/admin" 
                              target="_blank" 
                              rel="noopener noreferrer"
                              onClick={() => setDropdownOpen(false)}
                              className="w-full flex items-center gap-3 px-3 py-2 text-sm text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors font-medium"
                            >
                              <ShieldAlert className="h-4 w-4" /> Admin Dashboard
                            </a>
                          </>
                        )}
                        
                        <div className="h-px bg-border my-2" />
                        <button 
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors font-medium text-left"
                        >
                          <LogOut className="h-4 w-4" /> Logout
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Button asChild variant="outline" className="border-border hover:bg-muted">
                <Link to="/login">Login</Link>
              </Button>
            )}
          </nav>

          {/* Mobile Streak & Toggle */}
          <div className="flex items-center gap-2 md:hidden">
            {user && (
              <Link to={`/profile/${profile?.username}`} className="flex items-center gap-1.5 px-2.5 py-0.5 bg-orange-500/10 border border-orange-500/20 text-orange-500 rounded-full font-black text-xs select-none" title={`${profile?.streak_days || 0} Day Login Streak`}>
                <span className="animate-flame">🔥</span>
                <span>{profile?.streak_days || 0}</span>
              </Link>
            )}
            <button 
              className="text-foreground p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Nav */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-background/95 backdrop-blur-xl pt-24 px-6 md:hidden flex flex-col gap-5 overflow-y-auto pb-10"
          >
            <Link to="/archive" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
              Explore Archive
            </Link>
            <Link to="/leaderboard" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
              Leaderboard
            </Link>
            <Link to="/gallery" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
              Gallery
            </Link>
            <Link to="/wall" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
              Fan Wall
            </Link>
            {user ? (
              <>
                <Link to="/hub" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">Artist Hub</Link>
                <Link to="/quiz" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">Quiz</Link>
                <div className="h-px bg-border my-2" />
                <Link to={`/profile/${profile?.username}`} onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold text-primary">
                  View Profile
                </Link>
                <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
                  Dashboard
                </Link>
                <Link to="/dashboard/settings" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
                  Settings
                </Link>
                {isAdmin && (
                  <a href="/admin" target="_blank" rel="noopener noreferrer" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold text-amber-500">
                    Admin Dashboard
                  </a>
                )}
                <div className="h-px bg-border my-1" />
                <button onClick={() => { handleLogout(); setMobileMenuOpen(false); }} className="text-2xl font-heading font-bold text-red-500 text-left">
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="text-2xl font-heading font-bold">
                Login
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 pt-24">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-card mt-20 py-12" style={{ paddingBottom: "calc(3rem + env(safe-area-inset-bottom, 0px))" }}>
        <div className="container mx-auto px-6 text-center text-muted-foreground">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-border">
              <img src="/logo.png" alt="HailBantai Logo" className="w-full h-full object-cover" />
            </div>
            <span className="text-xl font-heading font-black text-foreground">
              <span className="text-primary font-black">H</span>ail<span className="text-primary font-black">B</span>antai
            </span>
          </div>
          <p className="max-w-md mx-auto mb-6">The definitive community archive for Emiway Bantai. Documenting history, achievements, and facts.</p>
          <div className="flex justify-center gap-4 text-sm">
            <Link to="/archive" className="hover:text-primary transition-colors">Archive</Link>
            <Link to="/leaderboard" className="hover:text-primary transition-colors">Leaderboard</Link>
            {user && <Link to="/hub" className="hover:text-primary transition-colors">Artist Hub</Link>}
            <Link to="/login" className="hover:text-primary transition-colors">Admin Login</Link>
          </div>
          <p className="mt-8 text-xs opacity-50">© {new Date().getFullYear()} HailBantai. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
