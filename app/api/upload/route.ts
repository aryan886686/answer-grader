import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, getCollections } from '@/lib/db';
import { extractTextFromPDF } from '@/lib/pdf';
import { extractQuestionsFromPaper } from '@/lib/ai';
import { ObjectId } from 'mongodb';
import formidable from 'formidable';
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function parseForm(req: NextRequest): Promise<{ fields: formidable.Fields; files: formidable.Files }> {
  const form = formidable({
    maxFileSize: 10 * 1024 * 1024, // 10MB
    filter: ({ mimetype }) => mimetype === 'application/pdf',
  });

  const buffer = Buffer.from(await req.arrayBuffer());
  const tmpDir = path.join(process.cwd(), 'tmp');
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  return new Promise((resolve, reject) => {
    form.parse({ ...req, body: buffer } as any, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { fields, files } = await parseForm(request);
    const type = Array.isArray(fields.type) ? fields.type[0] : fields.type;
    const questionPaperId = Array.isArray(fields.questionPaperId) ? fields.questionPaperId[0] : fields.questionPaperId;
    const title = Array.isArray(fields.title) ? fields.title[0] : fields.title;

    const file = Array.isArray(files.file) ? files.file[0] : files.file;
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const fileBuffer = fs.readFileSync(file.filepath);
    const extractedText = await extractTextFromPDF(fileBuffer);

    const { db } = await connectToDatabase();
    const { questionPapers, submissions } = getCollections(db);

    if (type === 'questionPaper') {
      // Extract questions using AI
      const questions = await extractQuestionsFromPaper(extractedText);

      const result = await questionPapers.insertOne({
        title: title || 'Untitled Paper',
        description: '',
        fileUrl: '', // In production, upload to cloud storage
        fileName: file.originalFilename || 'question-paper.pdf',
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
        answerSheetFileName: file.originalFilename || 'answer-sheet.pdf',
        extractedText,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Trigger grading asynchronously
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
    if (!qp) throw new Error('Question paper not found');

    const { gradeAnswerSheet } = await import('@/lib/ai');
    const questionResults = await gradeAnswerSheet(
      qp.extractedText,
      qp.questions,
      submission.extractedText
    );

    const totalMarks = questionResults.reduce((sum, q) => sum + q.marksAllocated, 0);
    const maxMarks = questionResults.reduce((sum, q) => sum + q.maxMarks, 0);
    const percentage = maxMarks > 0 ? (totalMarks / maxMarks) * 100 : 0;

    // Generate PDF report
    const { generateGradingReportPDF } = await import('@/lib/pdf');
    const pdfBytes = await generateGradingReportPDF(
      'Student', // Will be replaced with actual name
      qp.title,
      questionResults,
      totalMarks,
      maxMarks,
      percentage
    );

    // In production, upload PDF to cloud storage and save URL
    const reportPdfUrl = ''; // placeholder

    await gradingResults.insertOne({
      submissionId: submission._id,
      userId: submission.userId,
      questionPaperId: submission.questionPaperId,
      questionResults,
      totalMarks,
      maxMarks,
      percentage,
      reportPdfUrl,
      createdAt: new Date(),
    });

    await submissions.updateOne(
      { _id: submission._id },
      { $set: { status: 'completed', updatedAt: new Date() } }
    );
  } catch (error) {
    console.error('Grading error:', error);
    const { db } = await connectToDatabase();
    const { submissions } = getCollections(db);
    await submissions.updateOne(
      { _id: new ObjectId(submissionId) },
      { $set: { status: 'failed', updatedAt: new Date() } }
    );
  }
}