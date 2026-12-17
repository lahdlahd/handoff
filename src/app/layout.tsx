import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { DemoBar } from "@/components/DemoBar";
import { ToastProvider } from "@/components/ui";

export const metadata = {
  title: "Handoff — Pay on delivery, without the risk",
  description: "Buyers lock the money before you dispatch. It's released only when the rider scans the buyer's code at the door.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0B1F3A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <DemoBar />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
