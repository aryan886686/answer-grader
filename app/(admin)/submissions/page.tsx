'use client';

import { useState, useEffect } from 'react';
import { Clock, CheckCircle, AlertCircle, RefreshCw, Eye, Download } from 'lucide-react';
import { formatDate, getGrade, getGradeColor } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface Submission {
  _id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  questionPaperId: string;
  paperTitle?: string;
  answerSheetFileName: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export default function AdminSubmissionsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed'>('all');

  const fetchSubmissions = async () => {
    try {
      const res = await fetch('/api/admin?action=submissions');
      const data = await res.json();
      if (data.submissions) setSubmissions(data.submissions);
    } catch (err) {
      console.error('Failed to fetch submissions:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const handleRegrade = async (submissionId: string) => {
    if (!confirm('Re-grade this submission? This will overwrite the existing results.')) return;
    setActionLoading(submissionId);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regrade', submissionId }),
      });
      if (res.ok) {
        setSubmissions(submissions.map(s =>
          s._id === submissionId ? { ...s, status: 'pending', updatedAt: new Date().toISOString() } : s
        ));
      }
    } catch (err) {
      console.error('Failed to regrade:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const filteredSubmissions = filterStatus === 'all'
    ? submissions
    : submissions.filter(s => s.status === filterStatus);

  const statusColors = {
    pending: 'bg-gray-100 text-gray-700',
    processing: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
  };

  const statusIcons = {
    pending: <Clock className="w-4 h-4" />,
    processing: <RefreshCw className="w-4 h-4 animate-spin" />,
    completed: <CheckCircle className="w-4 h-4" />,
    failed: <AlertCircle className="w-4 h-4" />,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Submissions</h1>
          <p className="text-gray-600 mt-1">View and manage all answer sheet submissions</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="input w-auto"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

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
                  <th className="pb-3 font-medium px-6">Submission</th>
                  <th className="pb-3 font-medium px-6">User</th>
                  <th className="pb-3 font-medium px-6">Paper</th>
                  <th className="pb-3 font-medium px-6">File</th>
                  <th className="pb-3 font-medium px-6">Status</th>
                  <th className="pb-3 font-medium px-6">Submitted</th>
                  <th className="pb-3 font-medium px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      {submissions.length === 0 ? 'No submissions yet' : 'No submissions match the filter'}
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => (
                    <tr key={sub._id} className="hover:bg-gray-50">
                      <td className="py-4 px-6">
                        <span className="font-mono text-sm text-gray-500">{sub._id.slice(-8)}</span>
                      </td>
                      <td className="py-4 px-6">
                        <div>
                          <p className="font-medium text-gray-900">{sub.userName || 'Unknown'}</p>
                          <p className="text-sm text-gray-500">{sub.userEmail}</p>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-600">{sub.paperTitle || 'Unknown'}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{sub.answerSheetFileName}</td>
                      <td className="py-4 px-6">
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', statusColors[sub.status])}>
                          {statusIcons[sub.status]}
                          {sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-500">{formatDate(sub.createdAt)}</td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {sub.status === 'completed' && (
                            <button className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg" title="View results">
                              <Eye className="w-5 h-5" />
                            </button>
                          )}
                          {sub.status === 'failed' && (
                            <button
                              onClick={() => handleRegrade(sub._id)}
                              disabled={actionLoading === sub._id}
                              className="btn-secondary btn-sm flex items-center gap-1"
                            >
                              <RefreshCw className="w-4 h-4" />
                              Re-grade
                            </button>
                          )}
                          {sub.status === 'processing' && actionLoading === sub._id && (
                            <span className="text-sm text-gray-500">Re-grading...</span>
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