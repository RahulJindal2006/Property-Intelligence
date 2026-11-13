import Link from "next/link";
import Icon from "@/components/ui/Icon";

export default function NotFound() {
  return (
    <div className="gate">
      <span className="step-icon">
        <Icon name="search" />
      </span>
      <div>
        <h1 className="t-page">There is no page at this address</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          The link may be old, or the address mistyped. Everything in the app is one step from the overview.
        </p>
      </div>
      <div className="row wrap">
        <Link href="/" className="btn btn-primary">
          Go to the overview
        </Link>
        <Link href="/chat" className="btn">
          Ask a question
        </Link>
      </div>
    </div>
  );
}
