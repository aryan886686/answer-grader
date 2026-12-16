import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, getCollections } from '@/lib/db';
import { extractTextFromPDF } from '@/lib/pdf';
import { extractQuestionsFromPaper } from '@/lib/ai';
import { ObjectId } from 'mongodb';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();

    const type = formData.get('type') as string;
    const questionPaperId = formData.get('questionPaperId') as string;
    const title = formData.get('title') as string;
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Only PDF files are allowed' }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File size exceeds 10MB limit' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const extractedText = await extractTextFromPDF(fileBuffer);

    const { db } = await connectToDatabase();
    const { questionPapers, submissions } = getCollections(db);

    if (type === 'questionPaper') {
      const questions = await extractQuestionsFromPaper(extractedText);

      const result = await questionPapers.insertOne({
        title: title || 'Untitled Paper',
        description: '',
        fileUrl: '',
        fileName: file.name || 'question-paper.pdf',
        extractedText,
        questions,
        createdBy: new ObjectId(session.user.id),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return NextResponse.json({
        message: 'Question paper uploaded and questions extracted',
        questionPaperId: result.insertedId.toString(),
        questions,
      });
    } else if (type === 'answerSheet') {
      if (!questionPaperId) {
        return NextResponse.json({ error: 'Question paper ID required' }, { status: 400 });
      }

      const qp = await questionPapers.findOne({ _id: new ObjectId(questionPaperId) });
      if (!qp) {
        return NextResponse.json({ error: 'Question paper not found' }, { status: 400 });
      }

      const result = await submissions.insertOne({
        userId: new ObjectId(session.user.id),
        questionPaperId: new ObjectId(questionPaperId),
        answerSheetUrl: '',
        answerSheetFileName: file.name || 'answer-sheet.pdf',
        extractedText,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      gradeSubmission(result.insertedId.toString()).catch(console.error);

      return NextResponse.json({
        message: 'Answer sheet uploaded, grading started',
        submissionId: result.insertedId.toString(),
      });
    }

    return NextResponse.json({ error: 'Invalid upload type' }, { status: 400 });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

async function gradeSubmission(submissionId: string) {
  try {
    const { db } = await connectToDatabase();
    const { submissions, questionPapers, gradingResults } = getCollections(db);

    const submission = await submissions.findOne({ _id: new ObjectId(submissionId) });
    if (!submission) return;

    await submissions.updateOne(
      { _id: submission._id },
      { $set: { status: 'processing', updatedAt: new Date() } }
    );

    const qp = await questionPapers.findOne({ _id: submission.questionPaperId });
    if (!qp) throw new
