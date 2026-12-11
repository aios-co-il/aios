import { useEffect, useMemo, useState } from "react";
import {
  findAhrefsProject,
  firstGaPropertyId,
  gaPropertiesOf,
  gscSitesOf,
  pickGscSite,
} from "./seoIntegrationOptions";
import type { AhrefsProject, SeoIntegrationOption } from "./seoReportTypes";

/** What the new-report form needs from the dialog. */
export interface NewSeoReportFormInput {
  selectedClient: string;
  clientPreferredDomain: string;
  ahrefsProjects: Array<AhrefsProject>;
  gscIntegrations: Array<SeoIntegrationOption>;
  gaIntegrations: Array<SeoIntegrationOption>;
}

/**
 * Holds the new-report form: domain, Ahrefs project, GSC connection and site,
 * GA connection and property. Prefills from the client's website and picks
 * matching sources whenever the client or a connection changes.
 */
export function useNewSeoReportForm(input: NewSeoReportFormInput) {
  const { selectedClient, clientPreferredDomain, ahrefsProjects } = input;
  const [domainInput, setDomainInput] = useState("");
  const [selectedAhrefsProject, setSelectedAhrefsProject] =
    useState<string>("none");
  const [selectedGscIntegrationId, setSelectedGscIntegrationId] =
    useState<string>("none");
  const [selectedGscSite, setSelectedGscSite] = useState<string>("");
  const [selectedGaIntegrationId, setSelectedGaIntegrationId] =
    useState<string>("none");
  const [selectedGaProperty, setSelectedGaProperty] = useState<string>("");

  const selectedGscIntegration = useMemo(
    () =>
      (input.gscIntegrations || []).find(
        (i) => i.id === selectedGscIntegrationId,
      ),
    [input.gscIntegrations, selectedGscIntegrationId],
  );
  const gscAvailableSites = useMemo(
    () => gscSitesOf(selectedGscIntegration),
    [selectedGscIntegration],
  );
  const selectedGaIntegration = useMemo(
    () =>
      (input.gaIntegrations || []).find(
        (i) => i.id === selectedGaIntegrationId,
      ),
    [input.gaIntegrations, selectedGaIntegrationId],
  );
  const gaAvailableProperties = useMemo(
    () => gaPropertiesOf(selectedGaIntegration),
    [selectedGaIntegration],
  );

  useEffect(() => {
    if (!selectedClient) {
      setDomainInput("");
      setSelectedAhrefsProject("none");
      setSelectedGscIntegrationId("none");
      setSelectedGscSite("");
      setSelectedGaIntegrationId("none");
      setSelectedGaProperty("");
      return;
    }
    const prefill = clientPreferredDomain || "";
    setDomainInput(prefill);
    const match =
      prefill && ahrefsProjects.length
        ? findAhrefsProject(ahrefsProjects, prefill)
        : null;
    if (match) {
      setSelectedAhrefsProject(String(match.project_id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClient, clientPreferredDomain, ahrefsProjects.length]);

  useEffect(() => {
    if (selectedGscIntegrationId === "none" || gscAvailableSites.length === 0) {
      setSelectedGscSite("");
      return;
    }
    setSelectedGscSite(pickGscSite(gscAvailableSites, domainInput));
  }, [selectedGscIntegrationId, gscAvailableSites, domainInput]);

  useEffect(() => {
    if (
      selectedGaIntegrationId === "none" ||
      gaAvailableProperties.length === 0
    ) {
      setSelectedGaProperty("");
      return;
    }
    setSelectedGaProperty(firstGaPropertyId(gaAvailableProperties));
  }, [selectedGaIntegrationId, gaAvailableProperties]);

  return {
    domainInput,
    setDomainInput,
    selectedAhrefsProject,
    setSelectedAhrefsProject,
    selectedGscIntegrationId,
    setSelectedGscIntegrationId,
    selectedGscSite,
    setSelectedGscSite,
    selectedGaIntegrationId,
    setSelectedGaIntegrationId,
    selectedGaProperty,
    setSelectedGaProperty,
    gscAvailableSites,
    gaAvailableProperties,
  };
}

/** The form's current values and setters. */
export type NewSeoReportForm = ReturnType<typeof useNewSeoReportForm>;
