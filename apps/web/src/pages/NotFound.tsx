import { Link } from '../components/AppLink';

export default function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="text-7xl font-bold text-accent">404</p>
      <h1 className="mt-4 text-4xl" tabIndex={-1} data-page-heading>
        This stall has packed up
      </h1>
      <p className="mt-3 text-muted">The page you are looking for does not exist.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="btn btn-primary">
          Go home
        </Link>
        <Link to="/explore" className="btn btn-secondary">
          Explore food
        </Link>
      </div>
    </div>
  );
}
