import { MongoClient, Db, Collection } from 'mongodb';

const uri = process.env.MONGODB_URI!;
const dbName = 'answer-grader';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  // Create indexes
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('submissions').createIndex({ userId: 1, createdAt: -1 });
  await db.collection('submissions').createIndex({ status: 1 });
  await db.collection('questionPapers').createIndex({ createdBy: 1 });

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

export function getCollections(db: Db) {
  return {
    users: db.collection('users'),
    submissions: db.collection('submissions'),
    questionPapers: db.collection('questionPapers'),
    gradingResults: db.collection('gradingResults'),
  };
}

// Types
export interface User {
  _id?: string;
  name?: string;
  email: string;
  password?: string;
  image?: string;
  role: 'user' | 'admin';
  provider?: 'credentials' | 'google';
  emailVerified?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuestionPaper {
  _id?: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileName: string;
  extractedText: string;
  questions: Question[];
  createdBy: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Question {
  number: string;
  text: string;
  marks: number;
  expectedAnswer?: string;
}

export interface Submission {
  _id?: string;
  userId: string;
  questionPaperId: string;
  answerSheetUrl: string;
  answerSheetFileName: string;
  extractedText: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

export interface GradingResult {
  _id?: string;
  submissionId: string;
  userId: string;
  questionPaperId: string;
  questionResults: QuestionResult[];
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  reportPdfUrl?: string;
  createdAt: Date;
}

export interface QuestionResult {
  questionNumber: string;
  questionText: string;
  marksAllocated: number;
  maxMarks: number;
  studentAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  grammaticalErrors: GrammaticalError[];
  feedback: string;
  corrections: Correction[];
}

export interface GrammaticalError {
  type: 'spelling' | 'grammar' | 'punctuation' | 'capitalization' | 'sentence_structure';
  originalText: string;
  correctedText: string;
  explanation: string;
  position?: { start: number; end: number };
}

export interface Correction {
  type: 'missing_point' | 'incorrect_fact' | 'incomplete_answer' | 'extra_info';
  description: string;
  correctAnswer: string;
}