import Icon from "./Icon";

/** A grey block the shape of what is loading. */
export function Skeleton({ height = 120, width = "100%" }: { height?: number; width?: number | string }) {
  return <span className="sk" style={{ height, width }} aria-hidden="true" />;
}

export function LoadingPage({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack" style={{ gap: 16 }} aria-busy="true" aria-label="Loading">
      <Skeleton height={92} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={220} />
      ))}
    </div>
  );
}

export function Unreachable({ what = "This page" }: { what?: string }) {
  return (
    <div className="note note-red" role="alert">
      <Icon name="alert" />
      <div>
        <b>{what} could not load.</b> The API did not respond. If you are running this locally, start the backend with <span className="mono">uvicorn app.main:app --port 8000</span> and reload.
      </div>
    </div>
  );
}

/** Shown where a property's rent roll lists totals only. */
export function NoDetail({ what }: { what: string }) {
  return (
    <div className="note">
      <Icon name="info" />
      <div>
        <b>Not in the source report.</b> This property&apos;s rent roll lists totals only, with no resident rows, so {what} cannot be shown.
      </div>
    </div>
  );
}
