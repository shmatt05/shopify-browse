import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom';
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
import { AppProvider } from './app/state';
import { Layout } from './components/Layout';
import { Browse } from './pages/Browse';
import { Discover } from './pages/Discover';
import { Events } from './pages/Events';
import { New } from './pages/New';
import { NotFound } from './pages/NotFound';
import { Passes } from './pages/Passes';
import { Saved } from './pages/Saved';
import { SharedCart } from './pages/SharedCart';
import { Store, Stores } from './pages/Stores';

const router = createBrowserRouter([{
  element: <Layout />,
  children: [
    { path: '/', element: <Discover /> },
    { path: '/browse', element: <Browse /> },
    { path: '/new', element: <New /> },
    { path: '/passes', element: <Passes /> },
    { path: '/events', element: <Events /> },
    { path: '/saved', element: <Saved /> },
    { path: '/store', element: <Stores /> },
    { path: '/store/:domain', element: <Store /> },
    { path: '/cart/:domain', element: <SharedCart /> },
    { path: '/index.html', element: <Navigate to="/" replace /> },
    { path: '*', element: <NotFound /> },
  ],
}]);

createRoot(document.getElementById('root')!).render(
  <StrictMode><AppProvider><RouterProvider router={router} /></AppProvider></StrictMode>,
);
