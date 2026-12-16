'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type UploadStep = 'selectPaper' | 'uploadAnswer' | 'processing' | 'complete';

interface QuestionPaper {
  _id: string;
  title: string;
  questions: Array<{ number: string; text: string; marks: number }>;
}

export default function UploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<UploadStep>('selectPaper');
  const [questionPapers, setQuestionPapers] = useState<QuestionPaper[]>([]);
  const [selectedPaper, setSelectedPaper] = useState<QuestionPaper | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [submissionId, setSubmissionId] = useState('');

  const fetchQuestionPapers = async () => {
    try {
      const res = await fetch('/api/question-papers?active=true');
      const data = await res.json();
      if (data.papers) setQuestionPapers(data.papers);
    } catch {
      setError('Failed to load question papers');
    }
  };

  const handlePaperSelect = (paper: QuestionPaper) => {
    setSelectedPaper(paper);
    setStep('uploadAnswer');
  };

  const handleAnswerUpload = async (file: File) => {
    if (!selectedPaper) return;
    setStep('processing');
    setIsLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'answerSheet');
    formData.append('questionPaperId', selectedPaper._id);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setSubmissionId(data.submissionId);
      setStep('complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setStep('uploadAnswer');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent, onDrop: (file: File) => void) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files[0]?.type === 'application/pdf') {
      onDrop(e.dataTransfer.files[0]);
    }
  };

  if (step === 'selectPaper') {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Upload Answer Sheet</h1>
          <p className="text-gray-600 mt-1">Select a question paper and upload your answer sheet for AI grading</p>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Select Question Paper</h2>
          {questionPapers.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900">No question papers available</h3>
              <p className="text-gray-500 mt-1">Ask your instructor to upload a question paper first</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {questionPapers.map((paper) => (
                <button
                  key={paper._id}
                  onClick={() => handlePaperSelect(paper)}
                  className="p-4 border border-gray-200 rounded-xl hover:border-primary-300 hover:bg-primary-50 transition-colors text-left group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                      <FileText className="w-6 h-6 text-primary-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">{paper.title}</h3>
                      <p className="text-sm text-gray-500 mt-1">
                        {paper.questions.length} questions • {paper.questions.reduce((sum, q) => sum + q.marks, 0)} total marks
                      </p>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-primary-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (step === 'uploadAnswer') {
    const [dragActive, setDragActive] = useState(false);

    return (
      <div className="space-y-8">
        <div className="flex items-center gap-4">
          <button onClick={() => setStep('selectPaper')} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Upload Answer Sheet</h1>
            <p className="text-gray-600 mt-1">Selected: {selectedPaper?.title}</p>
          </div>
        </div>

        <div className="card">
          <div
            className={cn(
              'border-2 border-dashed rounded-xl p-8 text-center transition-colors',
              dragActive ? 'border-primary-400 bg-primary-50' : 'border-gray-200 hover:border-gray-300'
            )}
            onDragOver={(e) => { handleDragOver(e); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => { handleDragOver(e); setDragActive(false); handleDrop(e, handleAnswerUpload); }}
          >
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => e.target.files[0] && handleAnswerUpload(e.target.files[0])}
              className="hidden"
              id="answer-sheet"
              ref={(el) => el?.click()}
            />
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-lg font-medium text-gray-900">Drop your answer sheet PDF here</p>
            <p className="text-gray-500 mt-1">or click to browse (max 10MB)</p>
          </div>

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (step === 'processing') {
    return (
      <div className="text-center py-16">
        <div className="inline-flex items-center gap-3 mb-6">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          <span className="text-xl font-semibold text-gray-900">Grading in progress...</span>
        </div>
        <p className="text-gray-600">AI is evaluating your answer sheet. This may take a minute.</p>
        <p className="text-sm text-gray-500 mt-2">You'll be redirected to the results once complete.</p>
      </div>
    );
  }

  if (step === 'complete') {
    return (
      <div className="text-center py-16">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Grading Complete!</h1>
        <p className="text-gray-600 mb-8">Your answer sheet has been evaluated successfully.</p>
        <button
          onClick={() => router.push(`/dashboard/results/${submissionId}`)}
          className="btn-primary"
        >
          View Report
        </button>
      </div>
    );
  }

  return null;
}