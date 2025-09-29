import React, { useState } from 'react';
import  FileUpload  from './components/FileUpload';
import { ChatInterface } from './components/ChatInterface';
import  DataPreview  from './components/DataPreview';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Database, FileText, MessageCircle } from 'lucide-react';



interface UploadedFile {
  id: string;
  name: string;
  size: number;
  uploadedAt: Date;

  // ✅ match DataPreview.tsx
  columns: string[];
  preview: any[][];

  // ✅ keep structured summary
  summary: {
    rows: number;
    columns: number;
    dataTypes: Record<string, string>;
  };
}

interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  data?: {
    chart?: any;
    table?: any[];
    insights?: string[];
  };
}

function App() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeTab, setActiveTab] = useState<'upload' | 'data' | 'chat'>('upload');

  const handleFileUpload = (file: UploadedFile) => {
    setUploadedFiles(prev => [...prev, file]);
    setSelectedFile(file);
    setActiveTab('data');
    
    // Add welcome message for new file
    const welcomeMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'assistant',
      content: `File "${file.name}" has been successfully uploaded and processed! I found ${file.summary.rows} rows and ${file.summary.columns} columns. You can now ask me questions about your data.`,
      timestamp: new Date(),
      data: {
        insights: [
          `Dataset contains ${file.summary.rows.toLocaleString()} records`,
          `${file.summary.columns} columns detected`,
          `Data types: ${Object.entries(file.summary.dataTypes).map(([col, type]) => `${col}: ${type}`).slice(0, 3).join(', ')}${Object.keys(file.summary.dataTypes).length > 3 ? '...' : ''}`
        ]
      }
    };
    setChatMessages([welcomeMessage]);
  };

  const handleChatMessage = (message: string) => {
    if (!selectedFile) return;
    
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: message,
      timestamp: new Date()
    };

    setChatMessages(prev => [...prev, userMessage]);

    // Simulate AI processing
    setTimeout(() => {
      const aiResponse: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: generateAIResponse(message, selectedFile),
        timestamp: new Date(),
        data: generateMockData(message)
      };
      setChatMessages(prev => [...prev, aiResponse]);
    }, 1500);
  };

  const generateAIResponse = (query: string, file: UploadedFile | null): string => {
    if (!file) return "Please upload a file first to analyze your data.";
    
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('summary') || lowerQuery.includes('overview')) {
      return `Here's a summary of your dataset "${file.name}": The file contains ${file.summary.rows} rows and ${file.summary.columns} columns. I've identified various data types and can help you analyze trends, patterns, and relationships in your data.`;
    }
    
    if (lowerQuery.includes('trend') || lowerQuery.includes('pattern')) {
      return `I've analyzed the trends in your data. Based on the patterns I found, there are several interesting insights. The chart below shows the key trends over time.`;
    }
    
    if (lowerQuery.includes('average') || lowerQuery.includes('mean')) {
      return `I've calculated the averages for your numeric columns. The results show interesting patterns in your data distribution.`;
    }
    
    if (lowerQuery.includes('correlation') || lowerQuery.includes('relationship')) {
      return `I've analyzed the correlations between your data columns. The visualization below shows how different variables relate to each other.`;
    }
    
    return `I've analyzed your query about "${query}" and found some interesting insights in your data. Let me show you what I discovered.`;
  };

  const generateMockData = (query: string) => {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('chart') || lowerQuery.includes('trend') || lowerQuery.includes('pattern')) {
      return {
        chart: {
          type: 'line',
          data: Array.from({length: 12}, (_, i) => ({
            month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i],
            value: Math.floor(Math.random() * 100) + 50
          }))
        }
      };
    }
    
    if (lowerQuery.includes('table') || lowerQuery.includes('data')) {
      return {
        table: Array.from({length: 5}, (_, i) => ({
          id: i + 1,
          category: `Category ${i + 1}`,
          value: Math.floor(Math.random() * 1000),
          percentage: `${Math.floor(Math.random() * 100)}%`
        }))
      };
    }
    
    return {
      insights: [
        'Data quality score: 92%',
        'Missing values detected in 3 columns',
        'Outliers found in numeric columns',
        'Strong correlation between key variables'
      ]
    };
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      
      <div className="flex flex-1">
        <Sidebar
  files={uploadedFiles}
  selectedFile={selectedFile}
  onFileSelect={(file) => setSelectedFile(file)}
  activeTab={activeTab}
  onTabChange={(tab) => setActiveTab(tab)}
/>
        
        <main className="flex-1 p-6">
          {activeTab === 'upload' && (
            <div className="max-w-4xl mx-auto">
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Upload Your Data</h1>
                <p className="text-gray-600">Upload an Excel file to start analyzing your data with AI-powered insights</p>
              </div>
              <FileUpload onFileUpload={handleFileUpload} />
            </div>
          )}
          
          {activeTab === 'data' && selectedFile && (
            <div className="max-w-6xl mx-auto">
              <DataPreview file={selectedFile} />
            </div>
          )}
          
          {activeTab === 'chat' && (
            <div className="max-w-4xl mx-auto h-full">
              <ChatInterface 
                messages={chatMessages}
                onSendMessage={handleChatMessage}
                selectedFile={selectedFile}
              />
            </div>
          )}
          
          {activeTab === 'chat' && !selectedFile && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Database className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Selected</h3>
                <p className="text-gray-500">Upload and select a file to start chatting about your data</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;