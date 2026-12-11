import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type {
  ClientOption,
  PublishingArticle,
  PublishingSite,
  VercelProject,
  WordPressSite,
} from "./types";

// The generated Supabase types will include these tables after the migration is applied.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const publishingDb = supabase as any;

/** The tenant's publishing sites, Vercel projects, WordPress sites, clients and articles. */
export function usePublishingQueries(tenantId: string) {
  const { data: sites = [], isLoading: loadingSites } = useQuery({
    queryKey: ["publishing-sites", tenantId],
    queryFn: () => fetchSites(tenantId),
  });
  const {
    data: vercelProjects = [],
    isLoading: loadingVercel,
    refetch: refetchVercel,
  } = useQuery({
    queryKey: ["vercel-publishing-projects", tenantId],
    queryFn: () => fetchVercelProjects(tenantId),
    refetchInterval: 15000,
  });
  const { data: wordpressSites = [] } = useQuery({
    queryKey: ["publishing-wordpress-sites", tenantId],
    queryFn: () => fetchWordPressSites(tenantId),
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["publishing-clients", tenantId],
    queryFn: () => fetchClients(tenantId),
  });
  const { data: articles = [], isLoading: loadingArticles } = useQuery({
    queryKey: ["publishing-articles", tenantId],
    queryFn: () => fetchArticles(tenantId),
  });
  return {
    sites,
    loadingSites,
    vercelProjects,
    loadingVercel,
    refetchVercel,
    wordpressSites,
    clients,
    articles,
    loadingArticles,
  };
}

/** The tenant's publishing destinations, by site key. */
async function fetchSites(tenantId: string) {
  const { data, error } = await publishingDb
    .from("publishing_sites")
    .select(
      "id,site_key,name,destination_type,client_id,connection_id,base_url,categories,status,is_hidden",
    )
    .eq("tenant_id", tenantId)
    .order("site_key");
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<PublishingSite>;
}

/** The tenant's Vercel projects with their domains and latest deployment. */
async function fetchVercelProjects(tenantId: string) {
  const { data, error } = await supabase.functions.invoke(
    "domain-connections",
    { body: { tenant_id: tenantId, action: "list_projects" } },
  );
  if (error) {
    throw error;
  }
  if (!data?.success) {
    throw new Error(data?.detail || data?.error || "טעינת האתרים נכשלה");
  }
  return (data.projects ?? []) as Array<VercelProject>;
}

/** The tenant's active connected WordPress sites. */
async function fetchWordPressSites(tenantId: string) {
  const { data, error } = await publishingDb
    .from("social_media_wordpress_sites")
    .select("id,site_url,site_name,client_id,is_active")
    .eq("tenant_id", tenantId)
    .eq("is_active", true);
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<WordPressSite>;
}

/** The tenant's clients by name. */
async function fetchClients(tenantId: string) {
  const { data, error } = await publishingDb
    .from("clients")
    .select("id,name")
    .eq("tenant_id", tenantId)
    .order("name");
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<ClientOption>;
}

/** The tenant's latest 500 articles, newest source month first. */
async function fetchArticles(tenantId: string) {
  const { data, error } = await publishingDb
    .from("publishing_articles")
    .select(
      "id,client_id,customer_name,primary_keyword,proposed_topic,target_url,anchor_text,category,status,site_id,slug,live_url,published_at,source_month,source_sheet,source_row,title,excerpt,content,hero_image_url,inline_image_url,image_alt,faq,infographic,updated_at",
    )
    .eq("tenant_id", tenantId)
    .order("source_month", { ascending: false, nullsFirst: false })
    .order("customer_name")
    .limit(500);
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<PublishingArticle>;
}
