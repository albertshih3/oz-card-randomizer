import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App.tsx";
import { Provider } from "./provider.tsx";
import "@/styles/globals.css";
import { ClerkProvider } from "@clerk/react";
import { ThemeProvider } from "@/hooks/use-theme";
import { FirebaseSessionSync } from "@/components/firebase-session-sync";

import { DeferredAnalytics } from "@/components/deferred-analytics";
import { initGtagWhenIdle } from "@/lib/gtag";

// Clerk auth public key
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

// Check if key exists
if (!PUBLISHABLE_KEY) {
  throw new Error("Add your Clerk Publishable Key to the .env.local file");
}

// Initialize Google Analytics after first render/idle
initGtagWhenIdle();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <Provider>
          <ClerkProvider
            publishableKey={PUBLISHABLE_KEY}
            afterSignOutUrl="/"
            signInUrl="/sign-in"
          >
            <FirebaseSessionSync />
            <DeferredAnalytics />
            <App />
          </ClerkProvider>
        </Provider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>,
);
