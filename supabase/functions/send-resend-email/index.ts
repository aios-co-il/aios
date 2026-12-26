// send-resend-email — sends a single email via the Resend API.
// Body: { to, subject, html?, text?, fromEmail?, fromName?, replyTo?,
//         headers?, tags?, attachments?: [{filename, content (base64) | path (URL), contentType}] }
// A `path` attachment must be a public URL in our broadcast-media bucket;
// others are dropped so a caller cannot make Resend fetch an arbitrary URL.
import { handleSendResendEmail } from "./request/handle-request.ts";

Deno.serve(handleSendResendEmail);
