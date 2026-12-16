import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';
import { z } from 'zod';

const questionSchema = z.object({
  number: z.string(),
  text: z.string(),
  marks: z.number().min(1),
  expectedAnswer: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('id');
    const activeOnly = searchParams.get('active') === 'true';

    const { db } = await connectToDatabase();
    const { questionPapers } = getCollections(db);

    if (paperId) {
      const paper = await questionPapers.findOne({ _id: new ObjectId(paperId) });
      if (!paper) {
        return NextResponse.json({ error: 'Paper not found' }, { status: 404 });
      }
      return NextResponse.json({ paper });
    }

    const query = activeOnly ? { isActive: true } : { createdBy: new ObjectId(session.user.id) };
    const papers = await questionPapers.find(query).sort({ createdAt: -1 }).toArray();
    return NextResponse.json({ papers });
  } catch (error) {
    console.error('Fetch papers error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { paperId, questions } = body;

    if (!paperId || !questions) {
      return NextResponse.json({ error: 'Paper ID and questions required' }, { status: 400 });
    }

    const parsedQuestions = z.array(questionSchema).parse(questions);

    const { db } = await connectToDatabase();
    const { questionPapers } = getCollections(db);

    const paper = await questionPapers.findOne({ _id: new ObjectId(paperId) });
    if (!paper) {
      return NextResponse.json({ error: 'Paper not found' }, { status: 404 });
    }

    // Check ownership (unless admin)
    if ((session.user as any).role !== 'admin' && paper.createdBy.toString() !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await questionPapers.updateOne(
      { _id: new ObjectId(paperId) },
      { $set: { questions: parsedQuestions, updatedAt: new Date() } }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update paper error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}