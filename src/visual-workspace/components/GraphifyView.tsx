import { useState } from "react";
import {
  useGraphifyOverview,
  useGraphifyCommunity,
  useGraphifySearch,
  type GraphifyNode,
  type GraphifyCommunity,
} from "../hooks/useGraphify";
import { CommunityDrilldown } from "../graphify/CommunityDrilldown";
import { CommunityGrid } from "../graphify/CommunityGrid";
import {
  GraphifyError,
  GraphifyInactive,
  GraphifyLoading,
} from "../graphify/GraphifyStatus";
import { OverviewHeader } from "../graphify/OverviewHeader";
import { SearchResults } from "../graphify/SearchResults";
import { useDebounced } from "../graphify/useDebounced";

/** The system graph: community overview with search, or one community's subgraph. */
export function GraphifyView() {
  const { data: overview, isLoading, error } = useGraphifyOverview();
  const [selectedCommunity, setSelectedCommunity] =
    useState<GraphifyCommunity | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphifyNode | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const { data: searchHits = [], isFetching: searching } =
    useGraphifySearch(debouncedSearch);
  const subgraph = useGraphifyCommunity(selectedCommunity?.group_key ?? null);

  if (isLoading) {
    return <GraphifyLoading />;
  }
  if (error) {
    return <GraphifyError error={error} />;
  }
  if (!overview?.active) {
    return <GraphifyInactive />;
  }

  const communities = overview.communities ?? [];

  if (selectedCommunity) {
    return (
      <CommunityDrilldown
        community={selectedCommunity}
        subgraph={subgraph}
        selectedNode={selectedNode}
        onSelect={setSelectedNode}
        onBack={() => {
          setSelectedCommunity(null);
          setSelectedNode(null);
        }}
      />
    );
  }

  return (
    <div className="p-6 space-y-5 overflow-auto h-full" dir="rtl">
      <OverviewHeader
        overview={overview}
        search={search}
        onSearch={setSearch}
      />
      {debouncedSearch.trim().length >= 2 && (
        <SearchResults
          hits={searchHits}
          searching={searching}
          communities={communities}
          onOpen={setSelectedCommunity}
        />
      )}
      <CommunityGrid communities={communities} onOpen={setSelectedCommunity} />
    </div>
  );
}
