import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';
import { formatDate, getGrade, getGradeColor } from '@/lib/utils';
import { Award, Download, AlertCircle, CheckCircle, FileText, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface QuestionResult {
  questionNumber: string;
  questionText: string;
  marksAllocated: number;
  maxMarks: number;
  studentAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  grammaticalErrors: Array<{
    type: string;
    originalText: string;
    correctedText: string;
    explanation: string;
  }>;
  feedback: string;
  corrections: Array<{
    type: string;
    description: string;
    correctAnswer: string;
  }>;
}

async function getResultDetail(resultId: string, userId: string, userRole: string) {
  const { db } = await connectToDatabase();
  const { gradingResults, submissions, questionPapers } = getCollections(db);

  const result = await gradingResults.findOne({ _id: new ObjectId(resultId) });
  if (!result) return null;

  // Check ownership
  if (userRole !== 'admin') {
    const submission = await submissions.findOne({ _id: result.submissionId });
    if (!submission || submission.userId.toString() !== userId) {
      return null;
    }
  }

  const qp = await questionPapers.findOne({ _id: result.questionPaperId });
  const submission = await submissions.findOne({ _id: result.submissionId });

  return {
    ...result,
    questionPaperTitle: qp?.title || 'Unknown Paper',
    questionPaper: qp,
    submissionStatus: submission?.status,
  };
}

export default async function ResultDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }

  const result = await getResultDetail(id, session.user.id, (session.user as any).role);
  if (!result) {
    notFound();
  }

  const grade = getGrade(result.percentage);

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/results" className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{result.questionPaperTitle}</h1>
          <p className="text-gray-600 mt-1">Graded on {formatDate(result.createdAt)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Overall Score</h2>
            <span className={cn('px-3 py-1 rounded-full text-sm font-medium', getGradeColor(grade))}>
              <Award className="w-4 h-4 inline mr-1" />
              Grade: {grade}
            </span>
          </div>
          <div className="flex items-center gap-8">
            <div className="flex-1">
              <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-600 rounded-full transition-all duration-500"
                  style={{ width: `${result.percentage}%` }}
                />
              </div>
              <p className="text-sm text-gray-500 mt-2">{result.totalMarks} out of {result.maxMarks} marks</p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold text-gray-900">{result.percentage.toFixed(1)}%</p>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold text-gray-900 mb-4">Summary</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Total Questions</dt>
              <dd className="font-medium text-gray-900">{result.questionResults?.length || 0}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Correct Answers</dt>
              <dd className="font-medium text-green-600">
                {result.questionResults?.filter((q: QuestionResult) => q.isCorrect).length || 0}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Incorrect Answers</dt>
              <dd className="font-medium text-red-600">
                {result.questionResults?.filter((q: QuestionResult) => !q.isCorrect).length || 0}
              </dd>
            </div>
            <div className="flex justify-between border-t pt-3">
              <dt className="text-gray-500">Submission Status</dt>
              <dd className="font-medium text-gray-900 capitalize">{result.submissionStatus}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Detailed Question Analysis</h2>
        <div className="space-y-6">
          {result.questionResults?.map((qr: QuestionResult, index: number) => (
            <div key={index} className="border border-gray-200 rounded-xl overflow-hidden">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex flex-wrap items-center gap-4">
                <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium">
                  Q{qr.questionNumber}
                </span>
                <span className="text-sm text-gray-600">{qr.marksAllocated}/{qr.maxMarks} marks</span>
                <span className={cn(
                  'px-3 py-1 rounded-full text-sm font-medium',
                  qr.isCorrect ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                )}>
                  {qr.isCorrect ? <CheckCircle className="w-4 h-4 inline mr-1" /> Correct : <AlertCircle className="w-4 h-4 inline mr-1" /> Incorrect}
                </span>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Question</h4>
                  <p className="text-gray-700 whitespace-pre-wrap">{qr.questionText}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Your Answer</h4>
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 min-h-[100px] whitespace-pre-wrap text-gray-700">
                      {qr.studentAnswer || '(No answer provided)'}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Expected Answer</h4>
                    <div className="bg-green-50 p-4 rounded-lg border border-green-200 min-h-[100px] whitespace-pre-wrap text-gray-700">
                      {qr.expectedAnswer}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Feedback</h4>
                  <p className="text-gray-700 bg-blue-50 p-4 rounded-lg border border-blue-200">{qr.feedback}</p>
                </div>

                {qr.grammaticalErrors && qr.grammaticalErrors.length > 0 && (
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2 text-red-700">
                      <AlertCircle className="w-5 h-5" />
                      Grammatical Errors ({qr.grammaticalErrors.length})
                    </h4>
                    <div className="space-y-3">
                      {qr.grammaticalErrors.map((err, i) => (
                        <div key={i} className="bg-red-50 p-4 rounded-lg border border-red-200">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium capitalize">{err.type}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            <div>
                              <span className="text-gray-500">Original:</span>
                              <p className="text-red-700 font-medium mt-1 line-through">{err.originalText}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Corrected:</span>
                              <p className="text-green-700 font-medium mt-1">{err.correctedText}</p>
                            </div>
                          </div>
                          <p className="text-gray-600 text-sm mt-2">{err.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {qr.corrections && qr.corrections.length > 0 && (
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2 text-orange-700">
                      <FileText className="w-5 h-5" />
                      Content Corrections ({qr.corrections.length})
                    </h4>
                    <div className="space-y-3">
                      {qr.corrections.map((corr, i) => (
                        <div key={i} className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded text-xs font-medium">{corr.type.replace('_', ' ')}</span>
                          </div>
                          <p className="text-gray-700">{corr.description}</p>
                          <div className="mt-2 p-3 bg-white rounded border border-orange-100">
                            <span className="text-gray-500 text-sm">Correct Answer:</span>
                            <p className="text-gray-900 font-medium mt-1">{corr.correctAnswer}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card flex justify-end">
        <button className="btn-secondary flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download PDF Report
        </button>
      </div>
    </div>
  );
}