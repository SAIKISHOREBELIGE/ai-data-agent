import React from 'react';
import { Upload, Database, MessageCircle, FileText, Calendar, BarChart3 } from 'lucide-react';
import { SidebarProps, UploadedFile } from '../types';

export const Sidebar: React.FC<SidebarProps> = ({
  files,
  selectedFile,
  onFileSelect,
  activeTab,
  onTabChange
}) => {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (date: Date): string => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <aside className="w-80 shrink-0 bg-white border-r border-gray-200 flex flex-col h-full min-h-0 overflow-hidden">
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Workspace</h2>

        <nav className="space-y-2">
          <button
            onClick={() => onTabChange('upload')}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left transition-colors ${
              activeTab === 'upload'
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Upload className="h-5 w-5" />
            <span className="font-medium">Upload Data</span>
          </button>

          <button
            onClick={() => onTabChange('data')}
            disabled={!selectedFile}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left transition-colors ${
              activeTab === 'data' && selectedFile
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : selectedFile
                ? 'text-gray-600 hover:bg-gray-50'
                : 'text-gray-400 cursor-not-allowed'
            }`}
          >
            <Database className="h-5 w-5" />
            <span className="font-medium">Data Preview</span>
          </button>

          <button
            onClick={() => onTabChange('chat')}
            disabled={!selectedFile}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left transition-colors ${
              activeTab === 'chat' && selectedFile
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : selectedFile
                ? 'text-gray-600 hover:bg-gray-50'
                : 'text-gray-400 cursor-not-allowed'
            }`}
          >
            <MessageCircle className="h-5 w-5" />
            <span className="font-medium">AI Chat</span>
          </button>
        </nav>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">
          Recent Files ({files.length})
        </h3>

        <div className="space-y-3">
          {files.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No files uploaded yet</p>
            </div>
          ) : (
            files.map((file: UploadedFile) => (
              <div
                key={file.id}
                onClick={() => onFileSelect(file)}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  selectedFile?.id === file.id
                    ? 'border-blue-200 bg-blue-50 shadow-sm'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    <BarChart3
                      className={`h-8 w-8 ${
                        selectedFile?.id === file.id ? 'text-blue-600' : 'text-gray-400'
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-gray-900 truncate">
                      {file.name}
                    </h4>
                    <div className="mt-1 space-y-1">
                      <p className="text-xs text-gray-500">
                        {formatFileSize(file.size)}
                      </p>
                      <p className="text-xs text-gray-500 flex items-center space-x-1">
                        <Calendar className="h-3 w-3" />
                        <span>{formatDate(file.uploadedAt)}</span>
                      </p>
                      <div className="flex items-center space-x-2 text-xs text-gray-600">
                        <span>{file.summary.rows} rows</span>
                        <span>•</span>
                        <span>{file.summary.columns} cols</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
};
