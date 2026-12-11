export type FireResult = {
  url: string;
  id: string;
  reused: boolean;
  delivered?: boolean;
  parallel?: boolean;
  stickyUrl?: string;
};
