import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { Activity, Globe2, Users, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';

type DailyView = { date: string; views: number; visitors: number };
type CountryStats = { country: string; views: number; visitors: number };

type AnalyticsSummary = {
  dailyViews: DailyView[];
  topCountries: CountryStats[];
};

export default function Dashboard() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch('/api/analytics/admin/summary');
        const json = (await res.json()) as AnalyticsSummary;
        if (!cancelled) {
          setData(json);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load analytics');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading Dashboard...</div>;
  }

  const totalViews = data?.dailyViews.reduce((acc, curr) => acc + curr.views, 0) || 0;
  const totalVisitors = data?.dailyViews.reduce((acc, curr) => acc + (curr.visitors || 0), 0) || 0;
  const maxViewsDay = data?.dailyViews.reduce((prev, current) => (prev.views > current.views) ? prev : current, { date: 'N/A', views: 0, visitors: 0 });

  const COLORS = ['#f59e0b', '#d97706', '#b45309', '#92400e', '#78350f'];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="text-amber-600" />
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Analytics Dashboard</h2>
          <p className="text-sm text-slate-500">Overview of recent platform traffic and visitor distribution.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-emerald-600" />
            <p className="text-sm font-medium text-slate-500">Unique Visitors</p>
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{totalVisitors}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-amber-600" />
            <p className="text-sm font-medium text-slate-500">Total Views</p>
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{totalViews}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ArrowUpRight size={16} className="text-emerald-600" />
            <p className="text-sm font-medium text-slate-500">Peak Traffic Day</p>
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{maxViewsDay?.views || 0}</p>
          <p className="mt-1 text-xs text-slate-400">{maxViewsDay?.date}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Globe2 size={16} className="text-blue-600" />
            <p className="text-sm font-medium text-slate-500">Top Visited Region</p>
          </div>
          <p className="mt-2 text-3xl font-bold text-blue-600">{data?.topCountries[0]?.country || 'N/A'}</p>
          <p className="mt-1 text-xs text-slate-400">{data?.topCountries[0]?.views || 0} hits</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">Traffic Trend</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.dailyViews || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickFormatter={(val) => {
                    const d = new Date(val);
                    return `${d.getMonth() + 1}/${d.getDate()}`;
                  }}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 'bold', color: '#334155' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="views" 
                  name="Page Views"
                  stroke="#f59e0b" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }}
                  activeDot={{ r: 6, stroke: '#d97706', strokeWidth: 2 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="visitors" 
                  name="Unique Visitors"
                  stroke="#10b981" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }}
                  activeDot={{ r: 6, stroke: '#059669', strokeWidth: 2 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">Visitor Regions</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.topCountries || []} layout="vertical" margin={{ top: 0, right: 0, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="country" 
                  type="category" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#475569', fontWeight: 500 }}
                  width={40}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="views" radius={[0, 4, 4, 0]}>
                  {(data?.topCountries || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
