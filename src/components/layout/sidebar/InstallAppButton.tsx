import { useEffect, useState } from "react";
import { Download } from "lucide-react";

/** The browser's install prompt event, which TypeScript's DOM types lack. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Offers to install the web app when the browser allows it. */
export function InstallAppButton({ isCollapsed }: { isCollapsed: boolean }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    /** Keep the browser's prompt to show it when the user asks. */
    function handler(e: Event) {
      e.preventDefault();
      if (isInstallPrompt(e)) {
        setDeferredPrompt(e);
      }
    }

    window.addEventListener("beforeinstallprompt", handler);
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (isInstalled || !deferredPrompt) {
    return null;
  }

  /** Show the browser's prompt and hide the button once answered. */
  async function install(prompt: BeforeInstallPromptEvent) {
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  }

  return (
    <div className="p-2 border-t border-sidebar-border">
      <button
        onClick={() => void install(deferredPrompt)}
        className="flex items-center gap-2 w-full px-3 py-2 text-sm rounded-md hover:bg-sidebar-accent transition-colors"
        dir="rtl"
      >
        {!isCollapsed && (
          <span className="flex-1 text-right">התקן אפליקציה</span>
        )}
        <Download className="h-4 w-4" />
      </button>
    </div>
  );
}

/** The install prompt event carries prompt() and userChoice. */
function isInstallPrompt(e: Event): e is BeforeInstallPromptEvent {
  return "prompt" in e && "userChoice" in e;
}
