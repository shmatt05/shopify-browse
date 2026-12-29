import { Link } from 'react-router-dom';

export function NotFound() {
  return <main className="narrow"><h1>There’s nothing at this address</h1><p><Link to="/">Go to what’s on at 260</Link></p></main>;
}
