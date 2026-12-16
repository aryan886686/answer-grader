'use client';

import { useState } from 'react';
import { Save, Database, Key, Shield, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<'general' | 'database' | 'ai' | 'security'>('general');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // In a real app, call API to save settings
      showMessage('success', 'Settings saved successfully');
    } catch {
      showMessage('error', 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Settings</h1>
        <p className="text-gray-600 mt-1">Configure system settings and integrations</p>
      </div>

      {message && (
        <div className={cn(
          'p-4 rounded-lg flex items-center gap-3',
          message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
        )}>
          <span>{message.text}</span>
        </div>
      )}

      <div className="card">
        <div className="border-b border-gray-200 mb-6">
          <nav className="flex gap-8" aria-label="Admin settings tabs">
            {[
              { id: 'general', label: 'General', icon: Globe },
              { id: 'database', label: 'Database', icon: Database },
              { id: 'ai', label: 'AI Grading', icon: Key },
              { id: 'security', label: 'Security', icon: Shield },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={cn(
                  'flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors',
                  activeTab === tab.id
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                )}
              >
                <tab.icon className="w-5 h-5" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {activeTab === 'general' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-medium text-gray-900 mb-4">Site Configuration</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="siteName" className="label">Site Name</label>
                  <input id="siteName" type="text" defaultValue="Answer Grader" className="input" />
                </div>
                <div>
                  <label htmlFor="siteUrl" className="label">Site URL</label>
                  <input id="siteUrl" type="url" defaultValue="https://your-domain.com" className="input" />
                </div>
                <div>
                  <label htmlFor="supportEmail" className="label">Support Email</label>
                  <input id="supportEmail" type="email" defaultValue="support@example.com" className="input" />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">Maintenance Mode</h4>
                    <p className="text-sm text-gray-500">Disable access for non-admin users</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'database' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-medium text-gray-900 mb-4">Database Configuration</h3>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> Database connection is configured via environment variables.
                  Update <code className="bg-yellow-100 px-1.5 py-0.5 rounded">MONGODB_URI</code> in your deployment environment.
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label">MongoDB URI (Hidden)</label>
                  <input type="password" value="mongodb+srv://*****:*****@cluster0.*****.mongodb.net" className="input" readOnly />
                  <p className="text-sm text-gray-500 mt-1">Configured via MONGODB_URI environment variable</p>
                </div>
                <div>
                  <label className="label">Database Name</label>
                  <input type="text" value="answer-grader" className="input" readOnly />
                </div>
              </div>
            </div>
            <div className="pt-6 border-t border-gray-200">
              <h4 className="font-medium text-gray-900 mb-3">Connection Test</h4>
              <button className="btn-secondary">Test Connection</button>
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-medium text-gray-900 mb-4">AI Grading Configuration</h3>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800">
                  <strong>Current Provider:</strong> Anthropic Claude 3.5 Sonnet
                  <br />
                  API Key configured via <code className="bg-blue-100 px-1.5 py-0.5 rounded">ANTHROPIC_API_KEY</code> environment variable.
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label">Model</label>
                  <select className="input">
                    <option>Claude 3.5 Sonnet (Latest)</option>
                    <option>Claude 3.5 Haiku</option>
                    <option>Claude 3 Opus</option>
                  </select>
                </div>
                <div>
                  <label className="label">Temperature</label>
                  <input type="range" min="0" max="1" step="0.1" defaultValue="0.1" className="w-full" />
                  <p className="text-sm text-gray-500 mt-1">Lower = more consistent grading, Higher = more creative</p>
                </div>
                <div>
                  <label className="label">Max Tokens per Response</label>
                  <input type="number" defaultValue="8192" className="input" />
                </div>
              </div>
            </div>
            <div className="pt-6 border-t border-gray-200">
              <h4 className="font-medium text-gray-900 mb-3">Test AI Grading</h4>
              <button className="btn-secondary">Run Test Grading</button>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-medium text-gray-900 mb-4">Security Settings</h3>
              <div className="space-y-4">
                <div>
                  <label className="label">Session Duration</label>
                  <select className="input">
                    <option value="86400">1 Day</option>
                    <option value="604800" defaultValue>7 Days</option>
                    <option value="2592000">30 Days</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">Require Email Verification</h4>
                    <p className="text-sm text-gray-500">Users must verify email before accessing dashboard</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">Enable Google OAuth</h4>
                    <p className="text-sm text-gray-500">Allow users to sign in with Google</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">Rate Limiting</h4>
                    <p className="text-sm text-gray-500">Limit API requests per user</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                  </label>
                </div>
              </div>
            </div>
            <div className="pt-6 border-t border-gray-200">
              <h4 className="font-medium text-gray-900 mb-3">NextAuth Secret</h4>
              <p className="text-sm text-gray-500 mb-3">Current secret is configured via NEXTAUTH_SECRET environment variable.</p>
              <button className="btn-danger">Rotate Secret (Invalidates all sessions)</button>
            </div>
          </div>
        )}

        <div className="pt-6 border-t border-gray-200 flex justify-end">
          <button onClick={handleSave} disabled={isSaving} className="btn-primary flex items-center gap-2">
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}