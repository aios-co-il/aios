/** Stand-ins for the review's document viewer and page navigation. */
import { useEffect } from "react";

/** The viewer: shows its props and reports 3 pages once, like the PDF loader. */
export function ViewerStub(props: {
  fileUrl: string;
  mediaKind: unknown;
  forcePdf?: boolean;
  page: number;
  className?: string;
  onNumPagesChange: (n: number) => void;
}) {
  const { onNumPagesChange, ...shown } = props;
  useEffect(() => {
    onNumPagesChange(3);
    // Once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div data-testid="viewer" data-props={JSON.stringify(shown)} />;
}

/** Page navigation: previous and next. */
export function PageNavStub(props: {
  page: number;
  count: number;
  onChange: (p: number) => void;
}) {
  return (
    <div data-testid="page-nav" data-page={props.page} data-count={props.count}>
      <button
        type="button"
        data-testid="page-prev"
        onClick={() => props.onChange(props.page - 1)}
      />
      <button
        type="button"
        data-testid="page-next"
        onClick={() => props.onChange(props.page + 1)}
      />
    </div>
  );
}
