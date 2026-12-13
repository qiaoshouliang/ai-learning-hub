import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.AI_LEARNING_URL || "https://59-110-26-127.sslip.io";
const serverHost = new URL(serverUrl).host;

const config: CapacitorConfig = {
  appId: "com.ailearning.ios",
  appName: "AI 学习",
  webDir: "www",
  server: {
    url: serverUrl,
    cleartext: false,
    allowNavigation: [serverHost],
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#070b14",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#070b14",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#070b14",
    },
  },
};

export default config;
