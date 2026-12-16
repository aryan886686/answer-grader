import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';
import { formatDate, getGrade, getGradeColor } from '@/lib/utils';
import Link from 'next/link';
import { FileText, Award, Clock, TrendingUp, ArrowRight } from 'lucide-react';

async function getUserStats(userId: string) {
  const { db } = await connectToDatabase();
  const { submissions, gradingResults, questionPapers } = getCollections(db);

  const userSubmissions = await submissions.find({ userId: new ObjectId(userId) }).toArray();
  const submissionIds = userSubmissions.map(s => s._id);

  const results = await gradingResults.find({ submissionId: { $in: submissionIds } }).toArray();

  const completedSubmissions = userSubmissions.filter(s => s.status === 'completed').length;
  const pendingSubmissions = userSubmissions.filter(s => s.status === 'pending' || s.status === 'processing').length;

  const totalMarks = results.reduce((sum, r) => sum + r.totalMarks, 0);
  const totalMaxMarks = results.reduce((sum, r) => sum + r.maxMarks, 0);
  const avgPercentage = totalMaxMarks > 0 ? (totalMarks / totalMaxMarks) * 100 : 0;

  const recentResults = results
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return {
    totalSubmissions: userSubmissions.length,
    completedSubmissions,
    pendingSubmissions,
    avgPercentage,
    recentResults,
  };
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }

  const stats = await getUserStats(session.user.id);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {session.user.name || 'Student'}</h1>
        <p className="text-gray-600 mt-1">Here's an overview of your grading activity</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Submissions</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalSubmissions}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Completed</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.completedSubmissions}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <Award className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Pending</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.pendingSubmissions}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
              <Clock className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Average Score</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.avgPercentage.toFixed(1)}%</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Recent Results</h2>
          <Link href="/dashboard/results" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {stats.recentResults.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No results yet</h3>
            <p className="text-gray-500 mt-1">Upload an answer sheet to see your grades here</p>
            <Link href="/dashboard/upload" className="mt-4 inline-block btn-primary">
              Upload Answer Sheet
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 text-left text-sm text-gray-500">
                  <th className="pb-3 font-medium">Paper</th>
                  <th className="pb-3 font-medium">Score</th>
                  <th className="pb-3 font-medium">Grade</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {stats.recentResults.map((result) => (
                  <tr key={result._id?.toString()} className="hover:bg-gray-50">
                    <td className="py-4">
                      <p className="font-medium text-gray-900">{result.questionPaperTitle || 'Unknown Paper'}</p>
                      <p className="text-sm text-gray-500">{result.totalMarks}/{result.maxMarks} marks</p>
                    </td>
                    <td className="py-4 font-semibold text-gray-900">{result.percentage.toFixed(1)}%</td>
                    <td className="py-4">
                      <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', getGradeColor(getGrade(result.percentage)))}>
                        {getGrade(result.percentage)}
                      </span>
                    </td>
                    <td className="py-4 text-sm text-gray-500">{formatDate(result.createdAt)}</td>
                    <td className="py-4">
                      <Link
                        href={`/dashboard/results/${result._id?.toString()}`}
                        className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                      >
                        View Report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link href="/dashboard/upload" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-primary-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Upload Answer Sheet</h3>
              <p className="text-sm text-gray-500">Submit your answer sheet for AI grading</p>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/results" className="card hover:shadow-md transition-shadow group">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <Award className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">View All Results</h3>
              <p className="text-sm text-gray-500">Check your grading history and reports</p>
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