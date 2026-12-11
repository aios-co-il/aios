import { Briefcase, Folder, Mail, Phone } from "lucide-react";

type Props = {
  email: string | null | undefined;
  phone: string | null | undefined;
  folderLink: string | null | undefined;
};

/** Email, phone and the person's folder link. */
export function ProfileContact({ email, phone, folderLink }: Props) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-lg flex items-center gap-2">
        <Briefcase className="h-5 w-5" />
        פרטי קשר
      </h3>
      <div className="grid gap-3">
        <div className="flex items-center gap-3 text-sm">
          <Mail className="h-4 w-4 text-muted-foreground" />
          <span>{email || ""}</span>
        </div>
        {phone && (
          <div className="flex items-center gap-3 text-sm">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <span dir="ltr">{phone}</span>
          </div>
        )}
        {folderLink && (
          <div className="flex items-center gap-3 text-sm">
            <Folder className="h-4 w-4 text-muted-foreground" />
            <a
              href={folderLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              קישור לתיקיה
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
