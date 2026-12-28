/** The files a project sends with its answer: kept by the same rules as every Claude's files. */
export {
  type Fetcher,
  isVoiceNoteMime,
  keepReplyFiles,
  REPLY_FILE_LINK_SECONDS,
  type ReplyFile,
  withLinks,
} from "../_shared/project-routes/reply-files.ts";
