import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import { Key, Shield, CheckCircle, Eye, EyeOff } from "lucide-react";
import type { useGithubAgentActions } from "./useGithubAgentActions";
import type { useGithubAgentData } from "./useGithubAgentData";

/** The GitHub token and repository settings. */
export function GithubSettingsTab({
  data,
  actions,
}: {
  data: ReturnType<typeof useGithubAgentData>;
  actions: ReturnType<typeof useGithubAgentActions>;
}) {
  const { credential } = data;
  const {
    saveToken,
    tokenInput,
    setTokenInput,
    repoInput,
    setRepoInput,
    showToken,
    setShowToken,
  } = actions;

  return (
    <TabsContent value="settings" className="mt-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Key className="h-5 w-5" />
            GitHub Token
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {credential && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm text-green-700 dark:text-green-400">
                Token מוגדר
              </span>
              <span className="text-xs text-muted-foreground">
                ({readCredentialMetadata(credential.metadata).repo})
              </span>
            </div>
          )}
          <div>
            <Label>GitHub Personal Access Token</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type={showToken ? "text" : "password"}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                dir="ltr"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowToken(!showToken)}
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              צור Token ב-GitHub → Settings → Developer Settings → Personal
              Access Tokens → Fine-grained
            </p>
          </div>
          <div>
            <Label>Repository</Label>
            <Input
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="owner/repo"
              dir="ltr"
              className="mt-1"
            />
          </div>
          <Button
            onClick={() => saveToken.mutate()}
            disabled={!tokenInput || saveToken.isPending}
          >
            {credential ? "עדכן Token" : "שמור Token"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5" />
            הרשאות וביטחון
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              שינויי קוד דורשים אישור ידני
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              שינויי הרשאות דורשים אישור אדמין
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              כל פעולה נרשמת ביומן
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              Token מאוחסן מוצפן
            </li>
          </ul>
        </CardContent>
      </Card>
    </TabsContent>
  );
}

const text = z.string().optional().catch(undefined);

const credential = z.object({ repo: text }).catch({});

/** Metadata fields consumed by the GitHub credential panel. */
function readCredentialMetadata(value: unknown) {
  return credential.parse(value);
}
