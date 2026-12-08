import { Link } from 'react-router-dom';

export function NotFound() {
  return <section className="not-found"><span className="eyebrow">404 / OUT OF BOUNDS</span><h1>Wrong turn.<br /><em>Great game.</em></h1><p>This page isn't in play. Let's get you back to the collection.</p><Link className="button button-lime" to="/shop">Explore the shop</Link></section>;
}
