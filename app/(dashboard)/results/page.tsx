import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';
import { formatDate, getGrade, getGradeColor } from '@/lib/utils';
import Link from 'next/link';
import { FileText, Award, Download } from 'lucide-react';

async function getUserResults(userId: string) {
  const { db } = await connectToDatabase();
  const { gradingResults, submissions, questionPapers } = getCollections(db);

  const userSubmissions = await submissions.find({ userId: new ObjectId(userId) }).toArray();
  const submissionIds = userSubmissions.map(s => s._id);

  const results = await gradingResults.find({ submissionId: { $in: submissionIds } }).toArray();

  const enrichedResults = await Promise.all(results.map(async (r) => {
    const qp = await questionPapers.findOne({ _id: r.questionPaperId });
    const submission = userSubmissions.find(s => s._id.toString() === r.submissionId.toString());
    return {
      ...r,
      questionPaperTitle: qp?.title || 'Unknown Paper',
      status: submission?.status,
    };
  }));

  return enrichedResults.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export default async function ResultsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }

  const results = await getUserResults(session.user.id);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Results</h1>
        <p className="text-gray-600 mt-1">View all your graded answer sheets</p>
      </div>

      {results.length === 0 ? (
        <div className="card text-center py-16">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No results yet</h3>
          <p className="text-gray-500 mt-1">Upload an answer sheet to see your grades here</p>
          <Link href="/dashboard/upload" className="mt-4 inline-block btn-primary">
            Upload Answer Sheet
          </Link>
        </div>
      ) : (
        <div className="grid gap-6">
          {results.map((result) => (
            <Link
              key={result._id?.toString()}
              href={`/dashboard/results/${result._id?.toString()}`}
              className="card hover:shadow-md transition-shadow group"
            >
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 bg-primary-100 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <FileText className="w-7 h-7 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                      {result.questionPaperTitle}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {result.totalMarks} / {result.maxMarks} marks • {formatDate(result.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6 md:ml-auto">
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">{result.percentage.toFixed(1)}%</p>
                    <p className="text-sm text-gray-500">{result.totalMarks}/{result.maxMarks} marks</p>
                  </div>
                  <div className={cn('inline-flex items-center px-3 py-1 rounded-full text-sm font-medium', getGradeColor(getGrade(result.percentage)))}>
                    <Award className="w-4 h-4 mr-1" />
                    {getGrade(result.percentage)}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}