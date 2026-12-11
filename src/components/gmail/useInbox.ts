import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DateRange } from "react-day-picker";
import { supabase } from "@/integrations/supabase/client";
import {
  buildInboxQuery,
  withoutBlockedSenders,
  withRuleCategories,
} from "./gmailQuery";
import type { EmailPage } from "./gmailTypes";
import type { useGmailSettings } from "./useGmailSettings";
import { useInboxPaging } from "./useInboxPaging";
import { useMessageSelection } from "./useMessageSelection";

/** Messages on one inbox page. */
const PAGE_SIZE = 25;

/** The inbox's filters, selection, paging and the listed page of messages. */
export function useInbox(settings: ReturnType<typeof useGmailSettings>) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const selection = useMessageSelection();
  const paging = useInboxPaging(selection.clear);
  const { categories, categoryRules, allowedLabels } = settings;

  const inboxQuery = useMemo(
    () =>
      buildInboxQuery(
        { activeSearch, dateRange, categoryId },
        categories,
        categoryRules,
        allowedLabels,
      ),
    [
      activeSearch,
      dateRange,
      categoryId,
      categories,
      categoryRules,
      allowedLabels,
    ],
  );

  const {
    data: page,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: [
      "gmail-messages",
      inboxQuery.query,
      paging.currentPageToken,
      inboxQuery.labelIds,
    ],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("gmail-api", {
        body: {
          action: "list",
          query: inboxQuery.query,
          maxResults: PAGE_SIZE,
          pageToken: paging.currentPageToken,
          labelIds: inboxQuery.labelIds,
        },
      });
      if (error) {
        throw error;
      }
      return data as EmailPage;
    },
    enabled:
      !!settings.connectionStatus?.connected && settings.allowedLabelsLoaded,
  });

  const categoryMap = useMemo(
    () =>
      withRuleCategories(
        settings.savedCategories,
        page?.messages,
        categoryRules,
      ),
    [settings.savedCategories, page?.messages, categoryRules],
  );
  const messages = useMemo(
    () => withoutBlockedSenders(page?.messages, settings.blockedSenders),
    [page?.messages, settings.blockedSenders],
  );

  /** Searches for the typed text from the first page. */
  function submitSearch() {
    setActiveSearch(searchQuery);
    paging.resetPagination();
  }

  /** Shows a date range from the first page, clearing any search for quick ranges. */
  function showRange(range: DateRange | undefined, clearSearch = false) {
    if (clearSearch) {
      setSearchQuery("");
      setActiveSearch("");
    }
    setDateRange(range);
    paging.resetPagination();
  }

  return {
    searchQuery,
    setSearchQuery,
    submitSearch,
    dateRange,
    setDateRange,
    showRange,
    categoryId,
    setCategoryId,
    selection,
    paging,
    page,
    isLoading,
    refetch,
    messages,
    categoryMap,
    totalEstimate: page?.resultSizeEstimate || 0,
    totalPages: Math.max(
      1,
      Math.ceil((page?.resultSizeEstimate || 0) / PAGE_SIZE),
    ),
  };
}

/** The inbox as the page's sections read and change it. */
export type Inbox = ReturnType<typeof useInbox>;
