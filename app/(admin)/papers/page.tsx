'use client';

import { useState, useEffect } from 'react';
import { FileText, Trash2, ToggleLeft, ToggleRight, Edit, Eye, MoreVertical } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface QuestionPaper {
  _id: string;
  title: string;
  description: string;
  fileName: string;
  questions: Array<{ number: string; text: string; marks: number }>;
  createdBy: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AdminPapersPage() {
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [editingPaper, setEditingPaper] = useState<QuestionPaper | null>(null);
  const [editQuestions, setEditQuestions] = useState<typeof papers[0]['questions']>([]);

  const fetchPapers = async () => {
    try {
      const res = await fetch('/api/admin?action=papers');
      const data = await res.json();
      if (data.papers) setPapers(data.papers);
    } catch (err) {
      console.error('Failed to fetch papers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPapers();
  }, []);

  const handleToggleStatus = async (paperId: string, currentStatus: boolean) => {
    setActionLoading(paperId);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'togglePaperStatus', paperId, isActive: !currentStatus }),
      });
      if (res.ok) {
        setPapers(papers.map(p => p._id === paperId ? { ...p, isActive: !currentStatus } : p));
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (paperId: string) => {
    if (!confirm('Delete this question paper? All associated submissions and results will also be deleted.')) return;
    setActionLoading(paperId);
    try {
      const res = await fetch(`/api/admin?type=paper&id=${paperId}`, { method: 'DELETE' });
      if (res.ok) {
        setPapers(papers.filter(p => p._id !== paperId));
      }
    } catch (err) {
      console.error('Failed to delete paper:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleEditClick = (paper: QuestionPaper) => {
    setEditingPaper(paper);
    setEditQuestions(paper.questions.map(q => ({ ...q })));
  };

  const handleSaveQuestions = async () => {
    if (!editingPaper) return;
    setActionLoading(editingPaper._id);
    try {
      const res = await fetch('/api/question-papers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paperId: editingPaper._id, questions: editQuestions }),
      });
      if (res.ok) {
        setPapers(papers.map(p => p._id === editingPaper._id ? { ...p, questions: editQuestions } : p));
        setEditingPaper(null);
      }
    } catch (err) {
      console.error('Failed to save questions:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelEdit = () => {
    setEditingPaper(null);
    setEditQuestions([]);
  };

  const addQuestion = () => {
    setEditQuestions([...editQuestions, { number: String(editQuestions.length + 1), text: '', marks: 5 }]);
  };

  const updateQuestion = (index: number, field: string, value: string | number) => {
    setEditQuestions(editQuestions.map((q, i) => i === index ? { ...q, [field]: value } : q));
  };

  const removeQuestion = (index: number) => {
    setEditQuestions(editQuestions.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Question Papers</h1>
        <p className="text-gray-600 mt-1">Manage question papers and their questions</p>
      </div>

      {editingPaper && (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Editing: {editingPaper.title}</h2>
            <button onClick={handleCancelEdit} className="btn-secondary">Cancel</button>
          </div>
          <div className="space-y-4">
            {editQuestions.map((q, i) => (
              <div key={i} className="border border-gray-200 rounded-lg p-4 flex flex-col sm:flex-row gap-4">
                <input
                  type="text"
                  placeholder="Question number"
                  value={q.number}
                  onChange={(e) => updateQuestion(i, 'number', e.target.value)}
                  className="input w-24"
                />
                <input
                  type="text"
                  placeholder="Question text"
                  value={q.text}
                  onChange={(e) => updateQuestion(i, 'text', e.target.value)}
                  className="input flex-1"
                />
                <input
                  type="number"
                  placeholder="Marks"
                  value={q.marks}
                  onChange={(e) => updateQuestion(i, 'marks', parseInt(e.target.value) || 0)}
                  className="input w-24"
                  min={1}
                />
                <button
                  onClick={() => removeQuestion(i)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))}
            <button onClick={addQuestion} className="btn-secondary flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Question
            </button>
            <button onClick={handleSaveQuestions} disabled={actionLoading === editingPaper._id} className="btn-primary">
              {actionLoading === editingPaper._id ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 text-left text-sm text-gray-500">
                  <th className="pb-3 font-medium px-6">Paper</th>
                  <th className="pb-3 font-medium px-6">Questions</th>
                  <th className="pb-3 font-medium px-6">Total Marks</th>
                  <th className="pb-3 fontedium px-6">Status</th>
                  <th className="pb-3 font-medium px-6">Created</th>
                  <th className="pb-3 font-medium px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {papers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">No question papers yet</td>
                  </tr>
                ) : (
                  papers.map((paper) => (
                    <tr key={paper._id} className="hover:bg-gray-50">
                      <td className="py-4 px-6">
                        <div>
                          <p className="font-medium text-gray-900">{paper.title}</p>
                          <p className="text-sm text-gray-500">{paper.fileName}</p>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-600">{paper.questions.length}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">
                        {paper.questions.reduce((sum, q) => sum + q.marks, 0)}
                      </td>
                      <td className="py-4 px-6">
                        <button
                          onClick={() => handleToggleStatus(paper._id, paper.isActive)}
                          disabled={actionLoading === paper._id}
                          className={cn(
                            'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                            paper.isActive ? 'bg-primary-600' : 'bg-gray-200'
                          )}
                          role="switch"
                          aria-checked={paper.isActive}
                        >
                          <span
                            className={cn(
                              'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                              paper.isActive ? 'translate-x-6' : 'translate-x-1'
                            )}
                          />
                        </button>
                        <span className="ml-2 text-sm font-medium">
                          {paper.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-500">{formatDate(paper.createdAt)}</td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {editingPaper?._id === paper._id ? (
                            <>
                              <button onClick={handleSaveQuestions} disabled={actionLoading === paper._id} className="btn-primary btn-sm">
                                Save
                              </button>
                              <button onClick={handleCancelEdit} className="btn-secondary btn-sm">Cancel</button>
                            </>
                          ) : (
                            <>
                              <button onClick={() => handleEditClick(paper)} className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg" title="Edit questions">
                                <Edit className="w-5 h-5" />
                              </button>
                              <button onClick={() => handleDelete(paper._id)} disabled={actionLoading === paper._id} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg" title="Delete">
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}