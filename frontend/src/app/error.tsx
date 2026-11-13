"use client"; // error boundaries have to be client components

import { forgetReads } from "@/lib/api";
import Icon from "@/components/ui/Icon";

/** Shown in place of a page that failed while rendering. The rest of the app keeps working. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="gate">
      <span className="step-icon">
        <Icon name="alert" />
      </span>
      <div>
        <h1 className="t-page">This page hit an error</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          Something went wrong while drawing it. Nothing was changed. Try again, or use the menu to open another page.
        </p>
      </div>
      <div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            forgetReads(); // the data that broke the page may have been saved: ask for it again
            retry();
          }}
        >
          <Icon name="refresh" size={14} />
          Try again
        </button>
      </div>
    </div>
  );
}
