import "./style.css"
import Canvas from "./canvas"
import { supabase } from "./supabaseClient"
import { Player } from "./player"

class App {
  canvas: Canvas | null = null;
  player: Player | null = null;
  loginContainer = document.getElementById("login-container");
  loginButton = document.getElementById("login-button");

  constructor() {
    this.initAuth();
  }

  async initAuth() {
    console.log("Initializing Auth...");

    // ✅ TOKEN RECOVERY: If Supabase redirected back with a token hash,
    // extract and set the session manually. This handles the case where
    // Supabase's Site URL is misconfigured (pointing to localhost).
    const hash = window.location.hash;
    if (hash.includes("access_token=")) {
      console.log("Token hash detected in URL, extracting session...");
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session) {
          // Try to parse the hash manually and set the session
          const params = new URLSearchParams(hash.replace("#", "?").substring(1));
          const access_token = params.get("access_token");
          const refresh_token = params.get("refresh_token") || "";
          const provider_token = params.get("provider_token");
          if (access_token) {
            console.log("Setting session from URL hash...");
            const { error: setErr } = await supabase.auth.setSession({
              access_token,
              refresh_token
            });
            if (!setErr && provider_token) {
              console.log("Session set successfully from hash!");
              window.history.replaceState({}, document.title, window.location.pathname);
              this.startVisualiser(provider_token);
              return;
            }
          }
        } else if (data.session?.provider_token) {
          window.history.replaceState({}, document.title, window.location.pathname);
          this.startVisualiser(data.session.provider_token);
          return;
        }
      } catch (e) {
        console.error("Hash token extraction failed:", e);
      }
    }

    // Check for placeholder keys
    if (supabase.auth.getSession === undefined || (supabase as any).supabaseUrl?.includes("YOUR_SUPABASE_URL")) {
      const msg = "Configuration error: Supabase production keys are missing. Please add them to Vercel environment variables.";
      console.error(msg);
      alert(msg);
      return;
    }

    this.loginContainer = document.getElementById("login-container");
    this.loginButton = document.getElementById("login-button");

    if (this.loginButton) {
      console.log("Login button found, adding listener");
      this.loginButton.addEventListener("click", async (e) => {
        e.preventDefault();
        console.log("Connect clicked, initiating OAuth...");

        // Always redirect to the correct origin.
        // In production, this will be the Vercel URL.
        // In development, this will be localhost:5173.
        const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
        const redirectTo = isLocalhost
          ? window.location.origin
          : "https://spotify-visualiser.vercel.app";

        console.log("Redirect URL:", redirectTo);

        try {
          const { error } = await supabase.auth.signInWithOAuth({
            provider: "spotify",
            options: {
              scopes: "user-top-read user-read-recently-played",
              redirectTo
            }
          });
          if (error) console.error("OAuth error:", error);
        } catch (err) {
          console.error("Login catch error:", err);
        }
      });
    } else {
      console.error("Login button NOT found in DOM");
    }

    const { data: { session } } = await supabase.auth.getSession();
    console.log("Current session:", session ? "Active" : "None");

    if (session && session.provider_token) {
      console.log("Valid provider_token found, starting visualiser");
      this.startVisualiser(session.provider_token);
    } else {
      if (session && !session.provider_token) {
        console.warn("Session found but provider_token missing, signing out...");
        try {
          await supabase.auth.signOut();
        } catch (e) {
          console.error("Sign out fail:", e);
        }
      }
      this.showLogin();
    }

    supabase.auth.onAuthStateChange((event, session) => {
      console.log("Auth State Changed:", event, session ? "Session present" : "No session");
      if (session && session.provider_token && !this.canvas) {
        this.startVisualiser(session.provider_token);
      } else if (!session) {
        this.showLogin();
      }
    });
  }

  showLogin() {
    console.log("Showing login screen");
    if (this.loginContainer) {
      this.loginContainer.style.display = "flex";
      this.loginContainer.style.opacity = "1";
      this.loginContainer.style.pointerEvents = "auto";
    }
  }

  hideLogin() {
    console.log("Hiding login screen");
    if (this.loginContainer) {
      this.loginContainer.style.opacity = "0";
      this.loginContainer.style.pointerEvents = "none";
      setTimeout(() => {
        if (this.loginContainer) this.loginContainer.style.display = "none";
      }, 1000);
    }
  }

  showLoading() {
    const el = document.getElementById("app-loading");
    if (el) {
      el.style.opacity = "1";
      el.style.pointerEvents = "auto";
    }
  }

  hideLoading() {
    const el = document.getElementById("app-loading");
    if (el) {
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
    }
  }

  startVisualiser(spotifyToken: string) {
    this.hideLogin();
    this.showLoading();
    (window as any).SPOTIFY_TOKEN = spotifyToken;

    if (!this.player) {
      this.player = new Player();
    }

    if (!this.canvas) {
      this.canvas = new Canvas(this.player!);
      this.render();

      // Hide loading after a bit of time to allow planes to fetch & atlas to build
      setTimeout(() => this.hideLoading(), 2000);
    }
  }

  render() {
    if (this.canvas) {
      this.canvas.render();
      requestAnimationFrame(this.render.bind(this));
    }
  }
}

export default new App()
