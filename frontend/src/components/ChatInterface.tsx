import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, BarChart, Table, Lightbulb, Loader, TrendingUp } from 'lucide-react';
import { ChatMessageComponent } from './ChatMessage';
import { QuickActions } from './QuickActions';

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

interface UploadedFile {
  id: string;
  name: string;
  summary: {
    rows: number;
    columns: number;
  };
}

interface ChatInterfaceProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  selectedFile: UploadedFile | null;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  messages,
  onSendMessage,
  selectedFile
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Simulate typing indicator
    if (messages.length > 0 && messages[messages.length - 1].type === 'user') {
      setIsTyping(true);
      const timer = setTimeout(() => setIsTyping(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedValue = inputValue.trim();
    if (trimmedValue && selectedFile) {
      onSendMessage(trimmedValue);
      setInputValue('');
      // Auto-resize textarea back to single line
      if (inputRef.current) {
        inputRef.current.style.height = '48px';
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    
    // Auto-resize textarea
    const textarea = e.target;
    textarea.style.height = '48px';
    const scrollHeight = textarea.scrollHeight;
    if (scrollHeight > 48) {
      textarea.style.height = Math.min(scrollHeight, 120) + 'px';
    }
  };

  const quickActions = [
    {
      label: 'Show data summary',
      query: 'Give me a summary of this dataset',
      icon: BarChart
    },
    {
      label: 'Find trends',
      query: 'What are the main trends in this data?',
      icon: TrendingUp
    },
    {
      label: 'Data quality check',
      query: 'Check the data quality and show any issues',
      icon: Lightbulb
    },
    {
      label: 'Show correlations',
      query: 'What correlations exist between the columns?',
      icon: Table
    }
  ];

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-100 p-2 rounded-lg">
            <Bot className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">AI Data Assistant</h3>
            {selectedFile && (
              <p className="text-sm text-gray-600">
                Analyzing: {selectedFile.name}
              </p>
            )}
          </div>
        </div>
        
        {selectedFile && (
          <div className="text-right">
            <p className="text-sm text-gray-600">
              {selectedFile.summary.rows} rows • {selectedFile.summary.columns} columns
            </p>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <Bot className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Start a conversation</h3>
            <p className="text-gray-500 mb-6">
              Ask me anything about your data. I can help you find insights, create visualizations, and answer complex questions.
            </p>
            
            {selectedFile && (
              <QuickActions 
                actions={quickActions}
                onActionClick={(query) => onSendMessage(query)}
              />
            )}
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessageComponent key={message.id} message={message} />
            ))}
            
            {isTyping && (
              <div className="flex items-start space-x-3">
                <div className="bg-blue-100 p-2 rounded-lg">
                  <Bot className="h-5 w-5 text-blue-600" />
                </div>
                <div className="bg-gray-100 rounded-lg px-4 py-2 max-w-xs">
                  <div className="flex items-center space-x-2">
                    <Loader className="h-4 w-4 text-gray-600 animate-spin" />
                    <span className="text-gray-600 text-sm">AI is thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4">
        <form onSubmit={handleSubmit} className="flex space-x-3">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
              placeholder={
                selectedFile 
                  ? "Ask anything about your data..." 
                  : "Please select a file to start chatting"
              }
              disabled={!selectedFile}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:text-gray-500 resize-none transition-all duration-200"
              rows={1}
              style={{
                minHeight: '48px',
                maxHeight: '120px',
                resize: 'none',
                overflow: 'hidden'
              }}
            />
          </div>
          
          <button
            type="submit"
            disabled={!inputValue.trim() || !selectedFile}
            className="bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all duration-200 flex-shrink-0"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
        
        <p className="text-xs text-gray-500 mt-2">
          Press Enter to send, Shift + Enter for new line
        </p>
      </div>
    </div>
  );
};