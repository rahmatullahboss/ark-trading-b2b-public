import { Outlet, Link as RouterLink, useNavigate, useLocation } from 'react-router-dom';
import { Tag, FileText, Mail, LogOut, LayoutDashboard, Menu, X, Link, Image, Send, Megaphone, Settings, BookOpen, FolderTree } from 'lucide-react';
import { toast } from 'sonner';

import { useState } from 'react';

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Failed to logout');
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Products', path: '/products', icon: Tag },
    { name: 'Latest News', path: '/blog', icon: FileText },
    { name: 'Gallery', path: '/gallery', icon: Image },
    { name: 'Machine Guide', path: '/machine-guide', icon: BookOpen },
    { name: 'Partners', path: '/partners', icon: Link },
    { name: 'Categories', path: '/categories', icon: FolderTree },
    { name: 'Inquiries', path: '/inquiries', icon: Mail },
    { name: 'Subscribers', path: '/subscribers', icon: Send },
    { name: 'Marketing', path: '/marketing', icon: Megaphone },
    { name: 'Site Settings', path: '/settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-gray-100 font-sans overflow-hidden">
      {/* Mobile Header (Hamburger) */}
      <div className="md:hidden flex items-center justify-between bg-slate-900 text-white p-4 z-50 fixed top-0 w-full">
        <h1 className="text-xl font-bold text-amber-500 flex items-center gap-2">
          <LayoutDashboard size={24} /> Admin
        </h1>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden" 
          onClick={() => setIsSidebarOpen(false)} 
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white flex flex-col transform transition-transform duration-300 md:relative md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-6 hidden md:block">
          <h1 className="text-xl font-bold text-amber-500 flex items-center gap-2">
            <LayoutDashboard size={24} /> Admin Panel
          </h1>
        </div>
        
        <nav className="flex-1 px-4 py-8 md:py-2 space-y-2 mt-12 md:mt-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);
            return (
              <RouterLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
                onClick={() => setIsSidebarOpen(false)}
              >
                <Icon size={20} />
                {item.name}
              </RouterLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 w-full rounded-lg text-slate-300 hover:bg-slate-800 transition-colors text-left"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto pt-20 md:pt-8 p-4 md:p-8 w-full md:w-auto">
        <div className="max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
