import { Component, useState, useEffect } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';

// Error Boundary for the admin SPA
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AdminApp ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-slate-900 p-8">
          <h1 className="text-2xl font-semibold mb-4">Something went wrong</h1>
          <p className="text-slate-600 mb-6">An unexpected error occurred in the admin panel.</p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Placeholder Pages (we will build these soon)
import Login from './pages/Login';
import DashboardLayout from './components/DashboardLayout';
import Dashboard from './pages/Dashboard';
import ProductList from './pages/ProductList';
import ProductEdit from './pages/ProductEdit';
import BlogList from './pages/BlogList';
import BlogEdit from './pages/BlogEdit';
import GalleryList from './pages/GalleryList';
import GalleryEdit from './pages/GalleryEdit';
import InquiryList from './pages/InquiryList';
import PartnerList from './pages/PartnerList';
import PartnerEdit from './pages/PartnerEdit';
import Subscribers from './pages/Subscribers';
import MarketingList from './pages/MarketingList';
import MarketingCompose from './pages/MarketingCompose';
import MarketingDetail from './pages/MarketingDetail';
import SiteSettings from './pages/SiteSettings';
import MachineGuideList from './pages/MachineGuideList';
import MachineGuideEdit from './pages/MachineGuideEdit';
import CategoryList from './pages/CategoryList';
import CategoryEdit from './pages/CategoryEdit';

// Auth State Management (simple)
const ProtectedRoute = ({ isAuth }: { isAuth: boolean | null }) => {
  if (isAuth === null) return <div>Loading...</div>; // Checking auth
  if (!isAuth) return <Navigate to="/login" replace />;
  return <Outlet />;
};

export default function AdminApp() {
  const [isAuth, setIsAuth] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Check if the user is authenticated via the API
    fetch('/api/auth/me')
      .then((res) => {
        if (!cancelled) {
          if (res.ok) setIsAuth(true);
          else setIsAuth(false);
        }
      })
      .catch(() => { if (!cancelled) setIsAuth(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <Toaster position="top-right" richColors />
      <BrowserRouter basename="/admin">
        <ErrorBoundary>
        <Routes>
          <Route path="/login" element={<Login onLogin={() => setIsAuth(true)} />} />
          
          {/* Protected Routes inside the Dashboard Layout */}
          <Route element={<ProtectedRoute isAuth={isAuth} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/products" element={<ProductList />} />
              <Route path="/products/new" element={<ProductEdit />} />
              <Route path="/products/:id" element={<ProductEdit />} />
              <Route path="/blog" element={<BlogList />} />
              <Route path="/blog/new" element={<BlogEdit />} />
              <Route path="/blog/:id" element={<BlogEdit />} />
              <Route path="/gallery" element={<GalleryList />} />
              <Route path="/gallery/new" element={<GalleryEdit />} />
              <Route path="/gallery/:id" element={<GalleryEdit />} />
              <Route path="/machine-guide" element={<MachineGuideList />} />
              <Route path="/machine-guide/new" element={<MachineGuideEdit />} />
              <Route path="/machine-guide/:id" element={<MachineGuideEdit />} />
              <Route path="/inquiries" element={<InquiryList />} />
              <Route path="/subscribers" element={<Subscribers />} />
              <Route path="/marketing" element={<MarketingList />} />
              <Route path="/marketing/compose" element={<MarketingCompose />} />
              <Route path="/marketing/:id" element={<MarketingDetail />} />
              <Route path="/settings" element={<SiteSettings />} />
              <Route path="/partners" element={<PartnerList />} />
              <Route path="/partners/new" element={<PartnerEdit />} />
              <Route path="/partners/:id" element={<PartnerEdit />} />
              <Route path="/categories" element={<CategoryList />} />
              <Route path="/categories/new" element={<CategoryEdit />} />
              <Route path="/categories/:id" element={<CategoryEdit />} />
            </Route>
          </Route>
        </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </>
  );
}
