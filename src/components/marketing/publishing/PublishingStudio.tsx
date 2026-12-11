import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import { formatSourceMonth, normalizeClientName } from "./importCells";
import { usePublishingQueries } from "./publishingQueries";
import {
  articleClientOptionsOf,
  clientPublishableArticlesOf,
  correlateSites,
  filterArticles,
  pbnRowsFor,
  unrelatedProjectsOf,
} from "./publishingSelectors";
import { PILOT_DESIGN_STUDIOS, SITE_TEMPLATES } from "./siteTemplates";
import type { ArticleStatusFilter } from "./types";
import { useArticleEditor } from "./useArticleEditor";
import { useArticleGeneration } from "./useArticleGeneration";
import { useArticleImport } from "./useArticleImport";
import { useArticlePublishing } from "./useArticlePublishing";
import { useDomainDialog } from "./useDomainDialog";
import { useImageRegeneration } from "./useImageRegeneration";
import { usePbnNetwork } from "./usePbnNetwork";
import { useSiteActions } from "./useSiteActions";
import { useSiteCorrelationSync } from "./useSiteCorrelationSync";
import { useSiteDialog } from "./useSiteDialog";

/** The PBN publishing studio: magazines, Excel import of article tasks, writing and publishing. */
export function PublishingStudio({ tenantId }: { tenantId: string }) {
  const [busy, setBusy] = useState(false);
  const [articleStatusFilter, setArticleStatusFilter] =
    useState<ArticleStatusFilter>("all");
  const [articleClientFilter, setArticleClientFilter] = useState("all");

  const {
    sites,
    loadingSites,
    vercelProjects,
    loadingVercel,
    refetchVercel,
    clients,
    articles,
    loadingArticles,
  } = usePublishingQueries(tenantId);

  const siteByKey = useMemo(
    () => new Map(sites.map((site) => [site.site_key, site])),
    [sites],
  );
  const siteById = useMemo(
    () => new Map(sites.map((site) => [site.id, site])),
    [sites],
  );
  const clientByName = useMemo(
    () =>
      new Map(
        clients.map((client) => [normalizeClientName(client.name), client]),
      ),
    [clients],
  );
  const correlatedSites = useMemo(
    () => correlateSites(vercelProjects, sites),
    [sites, vercelProjects],
  );
  const visiblePbnSites = useMemo(
    () =>
      sites.filter(
        (site) => site.destination_type === "pbn" && !site.is_hidden,
      ),
    [sites],
  );
  const publishedArticles = useMemo(
    () => articles.filter((article) => article.status === "published"),
    [articles],
  );
  const articleClientOptions = useMemo(
    () => articleClientOptionsOf(articles),
    [articles],
  );
  const filteredArticles = useMemo(
    () => filterArticles(articles, articleStatusFilter, articleClientFilter),
    [articleClientFilter, articleStatusFilter, articles],
  );
  const clientPublishableArticles = useMemo(
    () => clientPublishableArticlesOf(articles, articleClientFilter),
    [articleClientFilter, articles],
  );
  const pbnRows = useMemo(
    () => pbnRowsFor(visiblePbnSites, vercelProjects),
    [vercelProjects, visiblePbnSites],
  );
  const unrelatedProjects = useMemo(
    () => unrelatedProjectsOf(correlatedSites, sites),
    [correlatedSites, sites],
  );
  const correlationSynced = useSiteCorrelationSync(correlatedSites, tenantId);

  const { createDefaultSites, hideVercelProject } = useSiteActions(
    tenantId,
    setBusy,
  );
  const {
    connectingDomain,
    domainDialogOpen,
    setDomainDialogOpen,
    selectedProject,
    setSelectedProject,
    domainName,
    setDomainName,
    assignDomain,
  } = useDomainDialog(tenantId);
  const {
    siteDialogOpen,
    setSiteDialogOpen,
    newSiteName,
    setNewSiteName,
    createVercelSite,
  } = useSiteDialog({ tenantId, setBusy, refetchVercel });
  const { networkProgress, createMissingPbnSites, refreshPbnDesign } =
    usePbnNetwork({
      tenantId,
      setBusy,
      refetchVercel,
      pbnRows,
      correlationSynced,
      closeSiteDialog: () => setSiteDialogOpen(false),
    });
  const {
    inputRef,
    previewRows,
    fileName,
    sheetCount,
    parseWorkbook,
    updatePreview,
    importRows,
  } = useArticleImport({ tenantId, sites, siteByKey, clientByName, setBusy });
  const {
    editingArticle,
    setEditingArticle,
    editorTitle,
    setEditorTitle,
    editorExcerpt,
    setEditorExcerpt,
    editorContent,
    setEditorContent,
    savingArticle,
    updateArticleClient,
    openArticleEditor,
    saveArticle,
  } = useArticleEditor(tenantId);
  const {
    generatingArticleIds,
    generationProgress,
    stopArticleGeneration,
    generateArticles,
  } = useArticleGeneration(tenantId);
  const { imageProgress, generateArticleImages } =
    useImageRegeneration(tenantId);
  const {
    selectedArticleIds,
    setSelectedArticleIds,
    publishingSelected,
    toggleArticle,
    approveAndPublishSelected,
    publishFilteredClient,
  } = useArticlePublishing({
    tenantId,
    articles,
    siteById,
    articleClientFilter,
    clientPublishableArticles,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-muted/10" dir="rtl">
      <div className="flex items-center gap-3 border-b bg-card/70 px-5 py-3">
        <Globe2 className="h-5 w-5 text-emerald-600" />
        <div className="flex-1">
          <h2 className="text-sm font-bold">ניהול PBN ומאמרים</h2>
          <p className="text-[11px] text-muted-foreground">
            Excel → כתיבה ועריכה → בחירת יעד → אישור → פרסום
          </p>
        </div>
        <Badge variant="outline">{visiblePbnSites.length} אתרי PBN</Badge>
        <Badge variant="outline">{articles.length} משימות</Badge>
      </div>
      <div className="flex items-center gap-3 border-b bg-background px-5 py-3">
        <Pencil className="h-4 w-4 text-emerald-600" />
        <div className="min-w-48">
          <div className="text-xs font-bold">צפייה ועריכת מאמר</div>
          <div className="text-[10px] text-muted-foreground">
            בחר מאמר כדי לפתוח את העורך המלא
          </div>
        </div>
        <Select
          onValueChange={(articleId) => {
            const article = articles.find((item) => item.id === articleId);
            if (article) {
              openArticleEditor(article);
            }
          }}
        >
          <SelectTrigger className="max-w-xl flex-1">
            <SelectValue placeholder="בחר לקוח, חודש או נושא..." />
          </SelectTrigger>
          <SelectContent>
            {articles.map((article) => (
              <SelectItem key={article.id} value={article.id}>
                {formatSourceMonth(article.source_month)} ·{" "}
                {article.customer_name || "מערכתי"} ·{" "}
                {article.title ||
                  article.proposed_topic ||
                  article.primary_keyword}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Tabs defaultValue="imports" className="flex min-h-0 flex-1 flex-col">
        <div className="border-b bg-background px-5 pt-2">
          <TabsList>
            <TabsTrigger value="imports">ייבוא Excel</TabsTrigger>
            <TabsTrigger value="articles">
              מאמרים ({articles.length})
            </TabsTrigger>
            <TabsTrigger value="published">
              פורסמו ({publishedArticles.length})
            </TabsTrigger>
            <TabsTrigger value="sites">
              אתרים ({visiblePbnSites.length})
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="imports" className="min-h-0 flex-1 mt-0">
          <ScrollArea className="h-full">
            <div className="space-y-4 p-5">
              {!sites.some((site) => site.destination_type === "pbn") &&
                !loadingSites && (
                  <Card className="flex items-center gap-4 border-amber-300 bg-amber-50 p-4">
                    <Globe2 className="h-8 w-8 text-amber-600" />
                    <div className="flex-1">
                      <h3 className="font-bold">הוספת רשת המגזינים</h3>
                      <p className="text-xs text-muted-foreground">
                        הפעולה יוצרת עשרה יעדי PBN במצב טיוטה. היא לא פורסת
                        דומיינים.
                      </p>
                    </div>
                    <Button onClick={createDefaultSites} disabled={busy}>
                      {busy && (
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                      )}
                      יצירת 10 מגזינים
                    </Button>
                  </Card>
                )}
              <Card className="p-5">
                <div className="flex items-center gap-4">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-100">
                    <FileSpreadsheet className="h-6 w-6 text-emerald-700" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold">העלאת טבלת קישורים</h3>
                    <p className="text-xs text-muted-foreground">
                      המערכת קוראת את כל הגיליונות ומזהה לקוח, ביטוי, נושא
                      ו-URL.
                    </p>
                  </div>
                  <Input
                    ref={inputRef}
                    className="hidden"
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(event) =>
                      event.target.files?.[0] &&
                      parseWorkbook(event.target.files[0])
                    }
                  />
                  <Button
                    variant="outline"
                    onClick={() => inputRef.current?.click()}
                    disabled={busy}
                  >
                    <Upload className="ml-2 h-4 w-4" />
                    בחר Excel
                  </Button>
                </div>
              </Card>
              {previewRows.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="flex items-center border-b p-4">
                    <div className="flex-1">
                      <h3 className="font-bold">תצוגה מקדימה — {fileName}</h3>
                      <p className="text-xs text-muted-foreground">
                        {previewRows.length} שורות · {sheetCount} גיליונות ·
                        מסודר מיוני אחורה
                      </p>
                    </div>
                    <Button
                      onClick={importRows}
                      disabled={
                        busy ||
                        !sites.length ||
                        previewRows.some((row) => row.errors.length > 0)
                      }
                    >
                      {busy ? (
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="ml-2 h-4 w-4" />
                      )}
                      ייבא משימות
                    </Button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-3 text-right">חודש שיוך</th>
                          <th className="p-3 text-right">לקוח</th>
                          <th className="p-3 text-right">
                            ביטוי עוגן וקישור חיצוני
                          </th>
                          <th className="p-3 text-right">נושא ומקור</th>
                          <th className="p-3 text-right">יעד פרסום</th>
                          <th className="p-3 text-right">קטגוריה</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows
                          .sort((a, b) =>
                            b.sourceMonth.localeCompare(a.sourceMonth),
                          )
                          .slice(0, 200)
                          .map((row, index) => {
                            const destination = siteByKey.get(row.siteKey);
                            const categories = destination?.categories.length
                              ? destination.categories
                              : (SITE_TEMPLATES.find(
                                  (site) => site.site_key === row.siteKey,
                                )?.categories ?? [row.category]);
                            return (
                              <tr
                                key={`${row.sheetName}-${row.rowNumber}`}
                                className="border-t"
                              >
                                <td className="whitespace-nowrap p-3 font-medium">
                                  {formatSourceMonth(row.sourceMonth)}
                                </td>
                                <td className="p-3">
                                  <div className="font-medium">
                                    {row.customerName || "—"}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {clientByName.has(
                                      normalizeClientName(row.customerName),
                                    )
                                      ? "משויך ללקוח במערכת"
                                      : "דורש שיוך ללקוח"}
                                  </div>
                                </td>
                                <td className="max-w-xs p-3">
                                  <div className="font-medium">
                                    {row.primaryKeyword || "—"}
                                  </div>
                                  <a
                                    className="mt-1 block truncate text-[10px] text-blue-600 hover:underline"
                                    href={row.targetUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {row.targetUrl || "ללא קישור"}
                                  </a>
                                  {row.errors.length > 0 && (
                                    <div className="mt-1 text-[10px] font-medium text-red-600">
                                      {row.errors.join(" · ")}
                                    </div>
                                  )}
                                </td>
                                <td className="max-w-sm p-3">
                                  <div>{row.topic || "—"}</div>
                                  <div className="mt-1 text-[10px] text-muted-foreground">
                                    {row.sheetName} · שורה {row.rowNumber}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <Select
                                    value={row.siteKey}
                                    onValueChange={(siteKey) => {
                                      const next = siteByKey.get(siteKey);
                                      updatePreview(index, {
                                        siteKey,
                                        category:
                                          next?.categories[0] ?? row.category,
                                      });
                                    }}
                                  >
                                    <SelectTrigger className="h-8 w-52">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {sites.map((site) => (
                                        <SelectItem
                                          key={site.site_key}
                                          value={site.site_key}
                                        >
                                          {site.destination_type === "pbn"
                                            ? "PBN"
                                            : "לקוח"}{" "}
                                          · {site.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="p-3">
                                  <Select
                                    value={row.category}
                                    onValueChange={(category) =>
                                      updatePreview(index, { category })
                                    }
                                  >
                                    <SelectTrigger className="h-8 w-44">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {categories.map((category) => (
                                        <SelectItem
                                          key={category}
                                          value={category}
                                        >
                                          {category}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                    {previewRows.length > 200 && (
                      <div className="p-3 text-center text-xs text-muted-foreground">
                        מוצגות 200 השורות הראשונות מתוך {previewRows.length}
                      </div>
                    )}
                  </div>
                </Card>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="articles" className="min-h-0 flex-1 mt-0">
          <ScrollArea className="h-full">
            <div className="space-y-3 p-5">
              <Card className="flex flex-wrap items-center gap-3 p-3">
                <div className="text-xs font-semibold">סינון מאמרים</div>
                <Select
                  value={articleStatusFilter}
                  onValueChange={(value) =>
                    setArticleStatusFilter(value as ArticleStatusFilter)
                  }
                >
                  <SelectTrigger className="h-8 w-40 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">הכול</SelectItem>
                    <SelectItem value="published">פורסמו</SelectItem>
                    <SelectItem value="unpublished">לא פורסמו</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={articleClientFilter}
                  onValueChange={setArticleClientFilter}
                >
                  <SelectTrigger className="h-8 w-64 text-xs">
                    <SelectValue placeholder="כל הלקוחות" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">כל הלקוחות</SelectItem>
                    {articleClientOptions.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Badge variant="secondary">
                  {filteredArticles.length} תוצאות
                </Badge>
                <div className="flex-1" />
                <Button
                  size="sm"
                  onClick={publishFilteredClient}
                  disabled={
                    articleClientFilter === "all" ||
                    !clientPublishableArticles.length ||
                    publishingSelected
                  }
                >
                  {publishingSelected ? (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Rocket className="ml-2 h-4 w-4" />
                  )}
                  פרסם ללקוח ({clientPublishableArticles.length})
                </Button>
              </Card>
              <Card className="flex flex-wrap items-center gap-3 p-3">
                <div className="flex-1 text-xs text-muted-foreground">
                  {generationProgress
                    ? `כותב מאמר ${Math.min(generationProgress.current + 1, generationProgress.total)} מתוך ${generationProgress.total}${generationProgress.stopping ? " · עוצר לאחר המאמר הנוכחי" : ""}`
                    : imageProgress
                      ? `מייצר תמונות למאמר ${Math.min(imageProgress.current + 1, imageProgress.total)} מתוך ${imageProgress.total}`
                      : `${selectedArticleIds.length} מאמרים נבחרו · כתיבה מרובה מוגבלת ל־10 בכל הרצה`}
                </div>
                {generatingArticleIds.length ? (
                  <Button
                    variant="destructive"
                    onClick={stopArticleGeneration}
                    disabled={Boolean(generationProgress?.stopping)}
                  >
                    <Square className="ml-2 h-4 w-4" />
                    {generationProgress?.stopping ? "עוצר..." : "עצור הרצה"}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => generateArticles(selectedArticleIds)}
                    disabled={
                      !selectedArticleIds.length || Boolean(imageProgress)
                    }
                  >
                    <Sparkles className="ml-2 h-4 w-4" />
                    כתיבת נבחרים
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => generateArticleImages(selectedArticleIds)}
                  disabled={
                    !selectedArticleIds.length ||
                    Boolean(imageProgress) ||
                    Boolean(generatingArticleIds.length)
                  }
                >
                  {imageProgress ? (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ImageIcon className="ml-2 h-4 w-4" />
                  )}
                  יצירת תמונות
                </Button>
                <Button
                  onClick={approveAndPublishSelected}
                  disabled={!selectedArticleIds.length || publishingSelected}
                >
                  {publishingSelected ? (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Rocket className="ml-2 h-4 w-4" />
                  )}
                  אשר ופרסם נבחרים
                </Button>
              </Card>
              <Card className="overflow-hidden">
                {loadingArticles ? (
                  <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-3">
                            <Checkbox
                              checked={
                                filteredArticles.length > 0 &&
                                filteredArticles.every((article) =>
                                  selectedArticleIds.includes(article.id),
                                )
                              }
                              onCheckedChange={(checked) => {
                                const filteredIds = new Set(
                                  filteredArticles.map((article) => article.id),
                                );
                                setSelectedArticleIds((current) =>
                                  checked
                                    ? [...new Set([...current, ...filteredIds])]
                                    : current.filter(
                                        (id) => !filteredIds.has(id),
                                      ),
                                );
                              }}
                            />
                          </th>
                          <th className="p-3 text-right">חודש שיוך</th>
                          <th className="p-3 text-right">לקוח</th>
                          <th className="p-3 text-right">ביטוי וקישור</th>
                          <th className="p-3 text-right">נושא</th>
                          <th className="p-3 text-right">אתר</th>
                          <th className="p-3 text-right">סטטוס</th>
                          <th className="p-3 text-right">פעולות</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredArticles.map((article) => {
                          const isGenerating = generatingArticleIds.includes(
                            article.id,
                          );
                          return (
                            <tr key={article.id} className="border-t">
                              <td className="p-3">
                                <Checkbox
                                  checked={selectedArticleIds.includes(
                                    article.id,
                                  )}
                                  onCheckedChange={(checked) =>
                                    toggleArticle(article.id, Boolean(checked))
                                  }
                                />
                              </td>
                              <td className="whitespace-nowrap p-3 font-medium">
                                {formatSourceMonth(article.source_month)}
                              </td>
                              <td className="p-3">
                                <div className="font-medium">
                                  {article.customer_name || "מערכתי"}
                                </div>
                                <div
                                  className={`text-[10px] ${article.client_id ? "text-emerald-700" : "text-amber-700"}`}
                                >
                                  {article.client_id ? "משויך" : "לא משויך"}
                                </div>
                              </td>
                              <td className="max-w-xs p-3">
                                <div className="font-medium">
                                  {article.primary_keyword}
                                </div>
                                {article.target_url && (
                                  <a
                                    className="block max-w-56 truncate text-[10px] text-blue-600 hover:underline"
                                    href={article.target_url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {article.target_url}
                                  </a>
                                )}
                              </td>
                              <td className="max-w-sm p-3">
                                <div className="truncate">
                                  {article.title || article.proposed_topic}
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {article.source_sheet}
                                  {article.source_row
                                    ? ` · שורה ${article.source_row}`
                                    : ""}
                                </div>
                              </td>
                              <td className="p-3">
                                {siteById.get(article.site_id ?? "")?.name ??
                                  "לא משויך"}
                                <div className="text-[10px] text-muted-foreground">
                                  {article.category}
                                </div>
                              </td>
                              <td className="p-3">
                                <Badge variant="outline">
                                  {article.status}
                                </Badge>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      generateArticles([article.id])
                                    }
                                    disabled={
                                      Boolean(generatingArticleIds.length) ||
                                      Boolean(imageProgress)
                                    }
                                  >
                                    {isGenerating ? (
                                      <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Sparkles className="ml-1 h-3.5 w-3.5" />
                                    )}
                                    כתיבה
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      generateArticleImages([article.id])
                                    }
                                    disabled={
                                      Boolean(imageProgress) ||
                                      Boolean(generatingArticleIds.length) ||
                                      !article.title
                                    }
                                  >
                                    <ImageIcon className="ml-1 h-3.5 w-3.5" />
                                    תמונות
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openArticleEditor(article)}
                                  >
                                    <Pencil className="ml-1 h-3.5 w-3.5" />
                                    צפייה ועריכה
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!filteredArticles.length && (
                      <div className="p-10 text-center text-sm text-muted-foreground">
                        לא נמצאו מאמרים לפי הפילטרים שנבחרו
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="published" className="min-h-0 flex-1 mt-0">
          <ScrollArea className="h-full">
            <div className="p-5">
              <Card className="overflow-hidden">
                {publishedArticles.length === 0 ? (
                  <div className="p-10 text-center text-sm text-muted-foreground">
                    עדיין אין מאמרים שפורסמו בפועל.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-3 text-right">תאריך שיוך</th>
                          <th className="p-3 text-right">לקוח</th>
                          <th className="p-3 text-right">מאמר</th>
                          <th className="p-3 text-right">האתר שבו פורסם</th>
                          <th className="p-3 text-right">קישור המאמר</th>
                          <th className="p-3 text-right">הקישור במאמר</th>
                        </tr>
                      </thead>
                      <tbody>
                        {publishedArticles.map((article) => {
                          const site = siteById.get(article.site_id ?? "");
                          return (
                            <tr key={article.id} className="border-t">
                              <td className="whitespace-nowrap p-3">
                                {formatSourceMonth(article.source_month)}
                              </td>
                              <td className="p-3 font-medium">
                                {article.customer_name || "מערכתי"}
                              </td>
                              <td className="max-w-sm p-3">
                                <div className="font-medium">
                                  {article.title || article.proposed_topic}
                                </div>
                                <div className="mt-1 text-[10px] text-muted-foreground">
                                  {article.primary_keyword}
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="font-medium">
                                  {site?.name ?? "אתר לא ידוע"}
                                </div>
                                <div
                                  className="max-w-52 truncate text-[10px] text-muted-foreground"
                                  dir="ltr"
                                >
                                  {site?.base_url ?? ""}
                                </div>
                              </td>
                              <td className="p-3">
                                {article.live_url ? (
                                  <Button size="sm" variant="outline" asChild>
                                    <a
                                      href={article.live_url}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <ExternalLink className="ml-1 h-3.5 w-3.5" />
                                      למאמר באתר
                                    </a>
                                  </Button>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-300 text-amber-700"
                                  >
                                    חסר קישור חי
                                  </Badge>
                                )}
                              </td>
                              <td className="max-w-xs p-3">
                                <div className="font-medium">
                                  {article.anchor_text ||
                                    article.primary_keyword}
                                </div>
                                {article.target_url ? (
                                  <a
                                    className="block max-w-64 truncate text-[10px] text-blue-600 hover:underline"
                                    href={article.target_url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {article.target_url}
                                  </a>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="sites" className="min-h-0 flex-1 mt-0">
          <ScrollArea className="h-full">
            <div className="p-5">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="font-bold">אתרי PBN</h3>
                  <p className="text-xs text-muted-foreground">
                    כל אתר במערכת מול פרויקט ה־Vercel, הבילד והדומיין שלו.
                  </p>
                </div>
                <Button onClick={() => setSiteDialogOpen(true)}>
                  <Plus className="ml-2 h-4 w-4" />
                  יצירת אתרים
                </Button>
              </div>
              {loadingVercel || loadingSites ? (
                <Loader2 className="mx-auto mt-12 h-6 w-6 animate-spin" />
              ) : (
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-xs text-muted-foreground">
                        <tr>
                          <th className="p-3 text-right">אתר PBN</th>
                          <th className="p-3 text-right">פרויקט Vercel</th>
                          <th className="p-3 text-right">בילד אחרון</th>
                          <th className="p-3 text-right">דומיין</th>
                          <th className="p-3 text-right">פעולות</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pbnRows.map(({ site, project, primaryDomain }) => (
                          <tr key={site.id} className="border-t">
                            <td className="p-3">
                              <div className="font-semibold">{site.name}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {site.site_key}
                              </div>
                              {PILOT_DESIGN_STUDIOS[site.site_key] && (
                                <div className="mt-1 text-[10px] text-emerald-700">
                                  {PILOT_DESIGN_STUDIOS[site.site_key]}
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              {project ? (
                                <>
                                  <div className="font-medium" dir="ltr">
                                    {project.name}
                                  </div>
                                  <div
                                    className="text-[10px] text-muted-foreground"
                                    dir="ltr"
                                  >
                                    {project.id}
                                  </div>
                                </>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-amber-300 text-amber-700"
                                >
                                  טרם נוצר ב-Vercel
                                </Badge>
                              )}
                            </td>
                            <td className="p-3">
                              <Badge
                                variant="outline"
                                className={
                                  project?.deployment?.state === "READY"
                                    ? "border-emerald-300 text-emerald-700"
                                    : ""
                                }
                              >
                                {project
                                  ? (project.deployment?.state ?? "טרם פורסם")
                                  : "—"}
                              </Badge>
                              {project?.deployment?.url && (
                                <div
                                  className="mt-1 max-w-52 truncate text-[10px] text-muted-foreground"
                                  dir="ltr"
                                >
                                  {project.deployment.url}
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              {primaryDomain &&
                              project?.deployment?.state === "READY" ? (
                                <a
                                  href={`https://${primaryDomain}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-emerald-700 hover:underline"
                                  dir="ltr"
                                >
                                  {primaryDomain}
                                </a>
                              ) : (
                                <span className="text-muted-foreground">
                                  {project?.deployment
                                    ? "ללא דומיין"
                                    : "ממתין לפרסום"}
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              {project?.deployment?.state === "READY" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedProject(project);
                                    setDomainName(primaryDomain ?? "");
                                    setDomainDialogOpen(true);
                                  }}
                                >
                                  דומיין
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  נדרש פרסום
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {unrelatedProjects.map(({ project }) => (
                          <tr key={project.id} className="border-t bg-muted/20">
                            <td className="p-3 text-muted-foreground">
                              לא שויך ל-PBN
                            </td>
                            <td className="p-3 font-medium" dir="ltr">
                              {project.name}
                            </td>
                            <td className="p-3">
                              <Badge variant="outline">
                                {project.deployment?.state ?? "—"}
                              </Badge>
                            </td>
                            <td className="p-3 text-muted-foreground">—</td>
                            <td className="p-3">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => hideVercelProject(project)}
                              >
                                הסתר
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
      <Dialog
        open={Boolean(editingArticle)}
        onOpenChange={(open) => !open && setEditingArticle(null)}
      >
        <DialogContent
          dir="rtl"
          className="max-h-[94vh] max-w-6xl overflow-y-auto p-0"
        >
          <div className="sticky top-0 z-10 border-b bg-background/95 px-6 py-4 backdrop-blur">
            <DialogHeader>
              <DialogTitle>צפייה ועריכת מאמר</DialogTitle>
            </DialogHeader>
          </div>
          {editingArticle && (
            <div className="space-y-5">
              <article className="mx-auto w-full max-w-4xl px-6 pt-6">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">
                    {editingArticle.category || "מגזין"}
                  </Badge>
                  <span>{formatSourceMonth(editingArticle.source_month)}</span>
                  <span>·</span>
                  <span>
                    {siteById.get(editingArticle.site_id ?? "")?.name ??
                      "לא משויך"}
                  </span>
                </div>
                <h1 className="max-w-3xl text-3xl font-black leading-tight md:text-5xl">
                  {editorTitle || editingArticle.proposed_topic || "ללא כותרת"}
                </h1>
                {editorExcerpt && (
                  <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground md:text-xl">
                    {editorExcerpt}
                  </p>
                )}
                {editingArticle.hero_image_url && (
                  <img
                    src={editingArticle.hero_image_url}
                    alt={editingArticle.image_alt || editorTitle}
                    className="mt-7 aspect-[16/8] w-full rounded-2xl object-cover shadow-sm"
                  />
                )}
                <div className="mx-auto mt-8 max-w-3xl space-y-5 text-base leading-8 md:text-lg">
                  {(Array.isArray(editingArticle.content)
                    ? editingArticle.content
                    : []
                  ).map((part, index) => {
                    if (part.startsWith("## ")) {
                      return (
                        <h2
                          key={index}
                          className="pt-4 text-2xl font-black md:text-3xl"
                        >
                          {part.slice(3)}
                        </h2>
                      );
                    }
                    if (part.startsWith("LIST: ")) {
                      return (
                        <ul
                          key={index}
                          className="list-disc space-y-2 rounded-xl bg-muted/50 px-9 py-5"
                        >
                          {part
                            .slice(6)
                            .split("|")
                            .map((item) => (
                              <li key={item}>{item.trim()}</li>
                            ))}
                        </ul>
                      );
                    }
                    if (part.startsWith("TIP: ")) {
                      return (
                        <aside
                          key={index}
                          className="rounded-xl border-r-4 border-primary bg-primary/5 p-5"
                        >
                          <strong>כדאי לדעת</strong>
                          <p className="mt-1">{part.slice(5).trim()}</p>
                        </aside>
                      );
                    }
                    return (
                      <div key={index}>
                        <p>{part}</p>
                        {editingArticle.inline_image_url &&
                          index ===
                            Math.floor(editingArticle.content.length / 2) && (
                            <img
                              src={editingArticle.inline_image_url}
                              alt={editingArticle.image_alt || editorTitle}
                              className="my-8 aspect-[16/9] w-full rounded-2xl object-cover"
                              loading="lazy"
                            />
                          )}
                      </div>
                    );
                  })}
                  {Array.isArray(editingArticle.infographic?.items) &&
                    editingArticle.infographic.items.length > 0 && (
                      <section className="my-10 rounded-2xl bg-slate-950 p-6 text-white md:p-8">
                        <h2 className="m-0 text-2xl font-black">
                          {editingArticle.infographic.title ||
                            "הדברים החשובים בקצרה"}
                        </h2>
                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                          {editingArticle.infographic.items.map(
                            (item, index) => (
                              <div
                                key={`${item.label}-${index}`}
                                className="rounded-xl border border-white/15 bg-white/5 p-4"
                              >
                                <div className="text-3xl font-black text-emerald-300">
                                  {item.value || "•"}
                                </div>
                                <h3 className="mt-1 font-bold">{item.label}</h3>
                                {item.description && (
                                  <p className="mt-1 text-sm leading-6 text-slate-300">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            ),
                          )}
                        </div>
                      </section>
                    )}
                  {Array.isArray(editingArticle.faq) &&
                    editingArticle.faq.length > 0 && (
                      <section className="my-10 border-t pt-8">
                        <h2 className="text-2xl font-black">שאלות נפוצות</h2>
                        <div className="mt-4 divide-y rounded-xl border px-5">
                          {editingArticle.faq.map((item, index) => (
                            <details
                              key={`${item.question}-${index}`}
                              className="group py-4"
                            >
                              <summary className="cursor-pointer font-bold">
                                {item.question}
                              </summary>
                              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                                {item.answer}
                              </p>
                            </details>
                          ))}
                        </div>
                      </section>
                    )}
                </div>
              </article>
              <div className="border-t bg-muted/20 px-6 py-6">
                <div className="mx-auto max-w-4xl space-y-5">
                  <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 md:grid-cols-3">
                    <div>
                      <div className="text-[10px] text-muted-foreground">
                        חודש שיוך מהאקסל
                      </div>
                      <div className="font-semibold">
                        {formatSourceMonth(editingArticle.source_month)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-muted-foreground">
                        ביטוי לקידום
                      </div>
                      <div className="font-semibold">
                        {editingArticle.primary_keyword}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-muted-foreground">
                        אתר פרסום
                      </div>
                      <div className="font-semibold">
                        {siteById.get(editingArticle.site_id ?? "")?.name ??
                          "לא משויך"}
                      </div>
                    </div>
                    <div className="md:col-span-3">
                      <div className="text-[10px] text-muted-foreground">
                        עמוד יעד
                      </div>
                      {editingArticle.target_url ? (
                        <a
                          href={editingArticle.target_url}
                          target="_blank"
                          rel="noreferrer"
                          className="break-all text-sm text-blue-600 hover:underline"
                        >
                          {editingArticle.target_url}
                        </a>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <Label>שיוך ללקוח במערכת</Label>
                    <Select
                      value={editingArticle.client_id ?? "none"}
                      onValueChange={async (value) => {
                        await updateArticleClient(editingArticle, value);
                        setEditingArticle({
                          ...editingArticle,
                          client_id: value === "none" ? null : value,
                        });
                      }}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">לא משויך</SelectItem>
                        {clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>כותרת המאמר</Label>
                    <Input
                      className="mt-1"
                      value={editorTitle}
                      onChange={(event) => setEditorTitle(event.target.value)}
                      placeholder="כותרת המאמר"
                    />
                  </div>
                  <div>
                    <Label>תקציר</Label>
                    <Textarea
                      className="mt-1 min-h-24"
                      value={editorExcerpt}
                      onChange={(event) => setEditorExcerpt(event.target.value)}
                      placeholder="תקציר קצר שיופיע בכרטיס המאמר"
                    />
                  </div>
                  <div>
                    <Label>גוף המאמר</Label>
                    <Textarea
                      className="mt-1 min-h-[360px] leading-7"
                      value={editorContent}
                      onChange={(event) => setEditorContent(event.target.value)}
                      placeholder="המאמר עדיין לא נכתב. לאחר יצירת התוכן הוא יופיע כאן ויהיה ניתן לערוך אותו לפני אישור."
                    />
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      הפרד פסקאות באמצעות שורה ריקה. הקישור לביטוי העוגן יתווסף
                      בפרסום.
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">{editingArticle.status}</Badge>
                    <Button
                      onClick={saveArticle}
                      disabled={savingArticle || !editorTitle.trim()}
                    >
                      {savingArticle ? (
                        <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="ml-2 h-4 w-4" />
                      )}
                      שמור מאמר
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={siteDialogOpen} onOpenChange={setSiteDialogOpen}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle>ניהול פריסת האתרים</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="font-semibold">רשת אתרי ה־PBN</div>
              <p className="mt-1 text-xs text-muted-foreground">
                אפשר להשלים אתרים חסרים או לפרוס מחדש את עיצוב המגזין. שלושת
                האתרים הראשונים (נקודת מבט, המצפן, מרחב עסקי) מקבלים עיצובי
                מגזין נפרדים לגמרי.
              </p>
              {networkProgress && (
                <div className="mt-3 text-xs font-medium">
                  {networkProgress.current} מתוך {networkProgress.total} ·{" "}
                  {networkProgress.name}
                </div>
              )}
              <Button
                className="mt-3 w-full"
                onClick={createMissingPbnSites}
                disabled={
                  busy ||
                  !pbnRows.some(
                    (row) => row.project?.deployment?.state !== "READY",
                  )
                }
              >
                {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}פרסם{" "}
                {
                  pbnRows.filter(
                    (row) => row.project?.deployment?.state !== "READY",
                  ).length
                }{" "}
                אתרים חסרים
              </Button>
              <Button
                className="mt-2 w-full"
                variant="outline"
                onClick={refreshPbnDesign}
                disabled={busy || !pbnRows.length}
              >
                {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}שדרג
                עיצוב בכל {pbnRows.length} האתרים
              </Button>
            </div>
            <div className="border-t pt-4">
              <Label>או צור אתר בודד</Label>
              <div className="mt-2">
                <Label>שם האתר</Label>
                <Input
                  className="mt-1"
                  value={newSiteName}
                  onChange={(event) => setNewSiteName(event.target.value)}
                  placeholder="לדוגמה: מגזין חדשנות"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              האתר ישוכפל מתבנית המגזין ויופיע אוטומטית ב־Vercel.
            </p>
            <Button
              className="w-full"
              onClick={createVercelSite}
              disabled={busy || !newSiteName.trim()}
            >
              {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}צור אתר
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={domainDialogOpen} onOpenChange={setDomainDialogOpen}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle>דומיין עבור {selectedProject?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>שם הדומיין</Label>
              <Input
                dir="ltr"
                className="mt-1 text-left"
                value={domainName}
                onChange={(event) => setDomainName(event.target.value)}
                placeholder="example.com"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              המערכת תחבר את הדומיין ל־Vercel ותעדכן את ה־DNS ב־IONOS.
            </p>
            <Button
              className="w-full"
              onClick={assignDomain}
              disabled={connectingDomain || !domainName.trim()}
            >
              {connectingDomain && (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              )}
              שייך דומיין
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
