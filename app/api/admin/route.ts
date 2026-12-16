import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectToDatabase, getCollections } from '@/lib/db';
import { ObjectId } from 'mongodb';

async function checkAdmin(session: any) {
  return session?.user && (session.user as any).role === 'admin';
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!await checkAdmin(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    const { db } = await connectToDatabase();
    const { users, submissions, questionPapers, gradingResults } = getCollections(db);

    if (action === 'stats') {
      const totalUsers = await users.countDocuments();
      const totalSubmissions = await submissions.countDocuments();
      const totalPapers = await questionPapers.countDocuments();
      const completedGradings = await gradingResults.countDocuments();
      const pendingSubmissions = await submissions.countDocuments({ status: 'pending' });
      const processingSubmissions = await submissions.countDocuments({ status: 'processing' });

      return NextResponse.json({
        totalUsers,
        totalSubmissions,
        totalPapers,
        completedGradings,
        pendingSubmissions,
        processingSubmissions,
      });
    }

    if (action === 'users') {
      const userList = await users.find({}, { projection: { password: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      return NextResponse.json({ users: userList });
    }

    if (action === 'submissions') {
      const submissionList = await submissions.find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      return NextResponse.json({ submissions: submissionList });
    }

    if (action === 'papers') {
      const papers = await questionPapers.find({})
        .sort({ createdAt: -1 })
        .toArray();
      return NextResponse.json({ papers });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Admin API error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!await checkAdmin(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { action, ...data } = body;

    const { db } = await connectToDatabase();
    const { users, submissions, questionPapers, gradingResults } = getCollections(db);

    if (action === 'toggleUserRole') {
      const { userId, role } = data;
      await users.updateOne(
        { _id: new ObjectId(userId) },
        { $set: { role, updatedAt: new Date() } }
      );
      return NextResponse.json({ success: true });
    }

    if (action === 'togglePaperStatus') {
      const { paperId, isActive } = data;
      await questionPapers.updateOne(
        { _id: new ObjectId(paperId) },
        { $set: { isActive, updatedAt: new Date() } }
      );
      return NextResponse.json({ success: true });
    }

    if (action === 'regrade') {
      const { submissionId } = data;
      await submissions.updateOne(
        { _id: new ObjectId(submissionId) },
        { $set: { status: 'pending', updatedAt: new Date() } }
      );
      // Trigger regrade
      const { gradeSubmission } = await import('@/app/api/upload/route');
      gradeSubmission(submissionId).catch(console.error);
      return NextResponse.json({ success: true, message: 'Regrading started' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Admin PATCH error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!await checkAdmin(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    const { db } = await connectToDatabase();
    const { users, submissions, questionPapers, gradingResults } = getCollections(db);

    if (type === 'paper' && id) {
      await questionPapers.deleteOne({ _id: new ObjectId(id) });
      await submissions.deleteMany({ questionPaperId: new ObjectId(id) });
      await gradingResults.deleteMany({ questionPaperId: new ObjectId(id) });
      return NextResponse.json({ success: true });
    }

    if (type === 'user' && id) {
      await users.deleteOne({ _id: new ObjectId(id) });
      await submissions.deleteMany({ userId: new ObjectId(id) });
      await gradingResults.deleteMany({ userId: new ObjectId(id) });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  } catch (error) {
    console.error('Admin DELETE error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}