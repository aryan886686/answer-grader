import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Users, FileText, Clock, CheckCircle, TrendingUp, ArrowRight } from 'lucide-react';
import { formatDate } from '@/lib/utils';

async function getAdminStats() {
  const res = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/admin?action=stats`, {
    headers: { Cookie: '' }, // Will be handled by NextAuth
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

export default async function AdminDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user as any).role !== 'admin') {
    redirect('/dashboard');
  }

  // Since we can't easily call API from server component with auth,
  // we'll fetch directly from DB
  const { connectToDatabase, getCollections } = await import('@/lib/db');
  const { db } = await connectToDatabase();
  const { users, submissions, questionPapers, gradingResults } = getCollections(db);

  const [
    totalUsers,
    totalSubmissions,
    totalPapers,
    completedGradings,
    pendingSubmissions,
    processingSubmissions,
    recentUsers,
    recentSubmissions,
  ] = await Promise.all([
    users.countDocuments(),
    submissions.countDocuments(),
    questionPapers.countDocuments(),
    gradingResults.countDocuments(),
    submissions.countDocuments({ status: 'pending' }),
    submissions.countDocuments({ status: 'processing' }),
    users.find({}, { projection: { password: 0 } }).sort({ createdAt: -1 }).limit(5).toArray(),
    submissions.find({}).sort({ createdAt: -1 }).limit(10).toArray(),
  ]);

  const avgScore = completedGradings > 0
    ? (await gradingResults.find({}).toArray()).reduce((sum, r) => sum + r.percentage, 0) / completedGradings
    : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-gray-600 mt-1">System overview and quick actions</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Link href="/admin/users" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{totalUsers}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </Link>

        <Link href="/admin/papers" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Question Papers</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{totalPapers}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </Link>

        <Link href="/admin/submissions" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Submissions</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{totalSubmissions}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </Link>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Score</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{avgScore.toFixed(1)}%</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Recent Users</h2>
            <Link href="/admin/users" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentUsers.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No users yet</p>
            ) : (
              recentUsers.map((user) => (
                <div key={user._id?.toString()} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium text-primary-700">
                        {user.name?.[0] || user.email?.[0]?.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{user.name || 'No name'}</p>
                      <p className="text-sm text-gray-500">{user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-medium',
                      user.role === 'admin'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-green-100 text-green-700'
                    )}>
                      {user.role}
                    </span>
                    <span className="text-xs text-gray-500">{formatDate(user.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Recent Submissions</h2>
            <Link href="/admin/submissions" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentSubmissions.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No submissions yet</p>
            ) : (
              recentSubmissions.map((sub) => (
                <div key={sub._id?.toString()} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center',
                      sub.status === 'completed' ? 'bg-green-100' :
                      sub.status === 'processing' ? 'bg-yellow-100' :
                      sub.status === 'failed' ? 'bg-red-100' : 'bg-gray-100'
                    )}>
                      {sub.status === 'completed' && <CheckCircle className="w-5 h-5 text-green-600" />}
                      {sub.status === 'processing' && <Clock className="w-5 h-5 text-yellow-600" />}
                      {sub.status === 'failed' && <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>}
                      {sub.status === 'pending' && <Clock className="w-5 h-5 text-gray-400" />}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Submission</p>
                      <p className="text-xs text-gray-500">{formatDate(sub.createdAt)}</p>
                    </div>
                  </div>
                  <span className={cn(
                    'px-2 py-1 rounded-full text-xs font-medium',
                    sub.status === 'completed' ? 'bg-green-100 text-green-700' :
                    sub.status === 'processing' ? 'bg-yellow-100 text-yellow-700' :
                    sub.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                  )}>
                    {sub.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link href="/admin/users" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Manage Users</h3>
              <p className="text-sm text-gray-500">View, edit roles, delete users</p>
            </div>
          </div>
        </Link>

        <Link href="/admin/papers" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Question Papers</h3>
              <p className="text-sm text-gray-500">Manage question papers and questions</p>
            </div>
          </div>
        </Link>

        <Link href="/admin/submissions" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <BarChart2 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">All Submissions</h3>
              <p className="text-sm text-gray-500">View and re-grade submissions</p>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}