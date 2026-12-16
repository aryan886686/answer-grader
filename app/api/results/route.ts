import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const submissionId = searchParams.get('submissionId');

    const { db } = await connectToDatabase();
    const { gradingResults, submissions, questionPapers } = getCollections(db);

    if (submissionId) {
      // Get specific result
      const result = await gradingResults.findOne({ submissionId: new ObjectId(submissionId) });
      if (!result) {
        return NextResponse.json({ error: 'Result not found' }, { status: 404 });
      }

      // Check ownership (unless admin)
      if ((session.user as any).role !== 'admin') {
        const submission = await submissions.findOne({ _id: new ObjectId(submissionId) });
        if (!submission || submission.userId.toString() !== session.user.id) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }

      const qp = await questionPapers.findOne({ _id: result.questionPaperId });
      const submission = await submissions.findOne({ _id: new ObjectId(submissionId) });

      return NextResponse.json({
        ...result,
        questionPaperTitle: qp?.title,
        submissionStatus: submission?.status,
      });
    } else {
      // Get all results for user
      const isAdmin = (session.user as any).role === 'admin';
      const query = isAdmin ? {} : { userId: new ObjectId(session.user.id) };

      const results = await gradingResults
        .find(query)
        .sort({ createdAt: -1 })
        .toArray();

      // Enrich with question paper titles
      const enrichedResults = await Promise.all(results.map(async (r) => {
        const qp = await questionPapers.findOne({ _id: r.questionPaperId });
        return {
          ...r,
          questionPaperTitle: qp?.title,
        };
      }));

      return NextResponse.json({ results: enrichedResults });
    }
  } catch (error) {
    console.error('Results fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch results' }, { status: 500 });
  }
}