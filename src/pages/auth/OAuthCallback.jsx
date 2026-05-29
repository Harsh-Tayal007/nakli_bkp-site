import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { account } from "@/lib/appwrite";
import { motion } from "framer-motion";
import { Loader2, AlertTriangle, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OAuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { checkSession, user, isNewUser, error: storeError } = useAuthStore();
  
  const [status, setStatus] = useState("loading"); // loading | error
  const [errorMessage, setErrorMessage] = useState("");
  
  const hasChecked = useRef(false);
  const isErrorParam = searchParams.get("error") === "true";

  useEffect(() => {
    // 1. Capture OAuth failure immediately from query params
    if (isErrorParam) {
      setStatus("error");
      setErrorMessage("Google sign-in was cancelled or failed. Please try again.");
      return;
    }

    if (hasChecked.current) return;
    hasChecked.current = true;

    const processOAuthSession = async () => {
      try {
        const userId = searchParams.get("userId");
        const secret = searchParams.get("secret");
        
        console.log("OAuthCallback search parameters:", {
          rawSearch: searchParams.toString(),
          userId: userId ? "Present (length: " + userId.length + ")" : "Missing",
          secret: secret ? "Present (length: " + secret.length + ")" : "Missing"
        });

        if (userId && secret) {
          console.log("Token-based OAuth callback detected. Finalizing session...");
          // Exchange the token for an active session
          const session = await account.createSession(userId, secret);
          console.log("Session created successfully:", session);
        } else {
          console.warn("OAuthCallback mounted without userId or secret in query parameters!");
        }

        // 2. Fetch the newly established Appwrite session and resolve profile atomically
        await checkSession(true); // Force blocking refresh to get the new session data
        
        // 3. Resolve the redirect destination based on clean in-memory state
        const state = useAuthStore.getState();
        if (state.user) {
          if (state.isNewUser) {
            navigate("/dashboard/settings", { replace: true });
          } else {
            navigate("/dashboard", { replace: true });
          }
        } else {
          throw new Error("Failed to retrieve user session after OAuth callback. (User state is empty)");
        }
      } catch (err) {
        console.error("OAuth session recovery error:", err);
        setStatus("error");
        setErrorMessage(
          err.message || "Failed to recover your authentication session. Please try logging in again."
        );
      }
    };

    processOAuthSession();
  }, [isErrorParam, checkSession, navigate, searchParams]);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background elegant glows */}
      <div className="pointer-events-none absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-20 bg-primary top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
      <div className="pointer-events-none absolute w-[300px] h-[300px] rounded-full blur-[80px] opacity-10 bg-amber-500 top-1/3 left-1/3" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-card/85 backdrop-blur-2xl border border-border rounded-3xl p-8 shadow-2xl relative z-10 text-center"
      >
        {status === "loading" ? (
          <div className="space-y-6 py-6">
            <div className="flex justify-center">
              <div className="relative flex items-center justify-center">
                {/* Glow ring */}
                <div className="absolute w-16 h-16 rounded-full border border-primary/20 animate-ping" />
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center shadow-lg shadow-primary/20">
                  <Loader2 className="h-7 w-7 text-primary-foreground animate-spin" />
                </div>
              </div>
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black font-heading tracking-tight text-foreground">
                Authenticating
              </h2>
              <p className="text-muted-foreground text-sm px-4">
                Securing your street network connection. Please wait...
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-500">
                <AlertTriangle className="h-7 w-7" />
              </div>
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black font-heading text-destructive tracking-tight">
                Sign-In Failed
              </h2>
              <p className="text-muted-foreground text-sm px-2 leading-relaxed">
                {errorMessage}
              </p>
            </div>

            <div className="pt-4">
              <Button
                onClick={() => navigate("/login", { replace: true })}
                className="w-full h-11 text-base font-bold shadow-lg shadow-primary/10 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <LogIn className="h-4 w-4" />
                Back to Login
              </Button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
