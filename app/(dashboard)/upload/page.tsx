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
