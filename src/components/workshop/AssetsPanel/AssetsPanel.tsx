import { useRef, useState } from "react";
import { toast } from "sonner";
import { hostLabel } from "../../../../supabase/functions/_shared/workshop/assets.ts";
import {
  MAX_ASSET_TEXT,
  normalizeLink,
  type WorkshopAsset,
} from "../workshopAssets";
import { AddLinkForm } from "./AddLinkForm";
import { AddTextForm } from "./AddTextForm";
import { AssetSections } from "./AssetSections";
import { type Adding, AssetsToolbar } from "./AssetsToolbar";
import { useAssetChanges } from "./useAssetChanges";

/** The project's inputs: files, links, briefs, references and what came with the client. */
export function AssetsPanel({
  tenantId,
  projectId,
  clientName,
  assets,
  loading,
}: {
  tenantId: string | undefined;
  projectId: string;
  clientName?: string | null;
  assets: Array<WorkshopAsset>;
  loading: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<Adding>(null);
  const [link, setLink] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [text, setText] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const changes = useAssetChanges(tenantId, projectId);

  /** Adds the typed link, titled by its host unless the user named it. */
  function addLink() {
    const url = normalizeLink(link);
    if (!url) {
      toast.error("הקישור לא תקין");
      return;
    }
    changes.run(async (owner) => {
      await changes.insert(owner, {
        asset_type: "link",
        title: linkTitle.trim() || hostLabel(url),
        url,
      });
      setLink("");
      setLinkTitle("");
      setAdding(null);
    }, "לא הצלחנו להוסיף את הקישור");
  }

  /** Saves the typed brief as a text asset. */
  function addText() {
    const body = text.trim();
    if (!body) {
      return;
    }
    changes.run(async (owner) => {
      await changes.insert(owner, {
        asset_type: "text",
        title: textTitle.trim() || "בריף",
        text: body.slice(0, MAX_ASSET_TEXT),
      });
      setText("");
      setTextTitle("");
      setAdding(null);
    }, "לא הצלחנו לשמור את הבריף");
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <AssetsToolbar
        clientName={clientName}
        input={input}
        busy={changes.busy}
        adding={adding}
        onAdding={setAdding}
        onUpload={(files) => changes.upload(files, input)}
      />
      {adding === "link" ? (
        <AddLinkForm
          link={link}
          linkTitle={linkTitle}
          busy={changes.busy}
          onLink={setLink}
          onLinkTitle={setLinkTitle}
          onAdd={addLink}
        />
      ) : null}
      {adding === "text" ? (
        <AddTextForm
          text={text}
          textTitle={textTitle}
          busy={changes.busy}
          onText={setText}
          onTextTitle={setTextTitle}
          onSave={addText}
        />
      ) : null}
      <AssetSections
        assets={assets}
        loading={loading}
        onToggleReference={changes.toggleReference}
        onDelete={changes.remove}
      />
    </div>
  );
}
