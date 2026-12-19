import { Compass, Home, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/common/UI";

export function NotFoundPage() {
  return (
    <div className="container py-5 ss-fade-in">
      <div className="mx-auto" style={{ maxWidth: 560 }}>
        <EmptyState
          icon={<Compass size={32} />}
          title="Page not found (404)"
          description="The page or product link you opened does not exist or may have been moved. Try browsing our catalog or heading back to the homepage."
          action={
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Link to="/" className="btn btn-ss-navy d-inline-flex align-items-center gap-2">
                <Home size={16} /> Back Home
              </Link>
              <Link to="/products" className="btn btn-outline-primary d-inline-flex align-items-center gap-2">
                <Search size={16} /> Browse Products
              </Link>
            </div>
          }
        />
      </div>
    </div>
  );
}
