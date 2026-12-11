import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { tabIdForRoute } from "@/lib/menuStructure";

/** The open sidebar tab, following the current route (e.g. /recordings → marketing). */
export function useSidebarActiveTab() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<string>("daily");

  useEffect(() => {
    const match = location.pathname.match(/^\/t\/[^/]+\/(.+)$/);
    if (!match) {
      return;
    }
    const subpath = match[1].replace(/\/+$/, "");
    const tabId = tabIdForRoute(`/${subpath.split("/")[0]}`);
    if (tabId) {
      setActiveTab(tabId);
    }
  }, [location.pathname]);

  return { activeTab, setActiveTab };
}
