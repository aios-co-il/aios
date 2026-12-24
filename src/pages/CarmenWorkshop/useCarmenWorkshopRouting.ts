import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ALL_CLIENTS_FILTER,
  clientFilterToParam,
  parseClientFilter,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import { WORKSHOP_UUID } from "./workshopUuid";

export function useCarmenWorkshopRouting() {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsedClient = parseClientFilter(searchParams.get("client"));
  const clientFilter =
    parsedClient && WORKSHOP_UUID.test(parsedClient)
      ? parsedClient.toLowerCase()
      : parsedClient;
  const clientParam = clientFilterToParam(clientFilter) ?? "all";
  const viewClientId =
    clientFilter &&
    clientFilter !== ALL_CLIENTS_FILTER &&
    WORKSHOP_UUID.test(clientFilter)
      ? clientFilter
      : null;
  const byClient = clientFilter === ALL_CLIENTS_FILTER;
  const projectParam = searchParams.get("project");
  const projectId =
    projectParam && WORKSHOP_UUID.test(projectParam)
      ? projectParam.toLowerCase()
      : null;
  const [blank, setBlank] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(() => !!viewClientId);

  const updateParams = useCallback(
    (
      change: (params: URLSearchParams) => void,
      options: { replace?: boolean } = {},
    ) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          change(next);
          return next;
        },
        { replace: options.replace },
      ),
    [setSearchParams],
  );

  const openProjectId = useRef(projectId);
  openProjectId.current = projectId;
  const openProject = useCallback(
    (id: string) => {
      setBlank(false);
      if (openProjectId.current === id) {
        return;
      }
      updateParams((params) => params.set("project", id));
    },
    [updateParams],
  );

  function selectClient(filter: MarketingClientFilter) {
    setBlank(false);
    updateParams(
      (params) => {
        params.set("client", clientFilterToParam(filter) ?? "all");
        params.delete("project");
      },
      { replace: true },
    );
  }

  useEffect(() => {
    if (projectId) {
      setBlank(false);
    }
  }, [projectId]);

  return {
    blank,
    setBlank,
    byClient,
    clientFilter,
    clientParam,
    projectId,
    projectsOpen,
    setProjectsOpen,
    updateParams,
    openProject,
    selectClient,
    viewClientId,
  };
}
