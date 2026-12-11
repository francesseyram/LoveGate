import type { NextConfig } from "next";
import path from "path";

// Tunnel preview of emulator mode (see lib/firebaseClient.ts): the page's own
// origin forwards to the local emulators, so a visitor on another machine
// reaches them through the tunnel.
const EMULATOR_PROXY =
  process.env.NEXT_PUBLIC_USE_EMULATORS === "1" && process.env.NEXT_PUBLIC_EMULATOR_PROXY === "1";
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "loveinc-ticketting";
const REGION = process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_REGION || "europe-west1";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  // Dev-server only: lets an ngrok preview load the page's scripts.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app", "*.ngrok.dev"],
  async rewrites() {
    if (!EMULATOR_PROXY) return [];
    const auth = "http://127.0.0.1:9099";
    return [
      { source: "/__functions/:name", destination: `http://127.0.0.1:5001/${PROJECT}/${REGION}/:name` },
      { source: "/identitytoolkit.googleapis.com/:path*", destination: `${auth}/identitytoolkit.googleapis.com/:path*` },
      { source: "/securetoken.googleapis.com/:path*", destination: `${auth}/securetoken.googleapis.com/:path*` },
      { source: "/emulator/:path*", destination: `${auth}/emulator/:path*` },
    ];
  },
};

export default nextConfig;
