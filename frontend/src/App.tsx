
import React, { useState } from "react";
import { Database } from "lucide-react";

import { ChatInterface } from "./components/ChatInterface";
import DataPreview from "./components/DataPreview";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  uploadedAt: Date;
  columns: string[];
  preview: any[];
  summary: {
    rows: number;
    columns: number;
    dataTypes: Record<string, string>;
  };
}

interface ChatMessage {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  data?: {
    chart?: string;
    table?: Record<string, unknown>[];
    insights?: string[];
  };
}

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

// File Upload Component
function FileUpload({
  onFileUpload,
}: {
  onFileUpload: (file: UploadedFile) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const uploadFile = async (file?: File) => {
    if (!file) return;

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Unable to upload file.");
      }

      if (!result.file_id) {
        throw new Error("Backend did not return a file ID.");
      }

      const uploadedFile: UploadedFile = {
        id: result.file_id,
        name: result.filename || file.name,
        size: result.size || file.size,
        uploadedAt: new Date(result.uploaded_at || Date.now()),
        columns: result.columns || [],
        preview: result.preview || [],
        summary: {
          rows: result.summary?.rows ?? result.rows ?? 0,
          columns:
            result.summary?.columns ??
            result.columns?.length ??
            0,
          dataTypes:
            result.summary?.dataTypes ??
            result.summary?.data_types ??
            result.data_types ??
            {},
        },
      };

      onFileUpload(uploadedFile);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to upload file."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-lg border-2 border-dashed border-gray-300 bg-white p-8 text-center">
      <label className="cursor-pointer">
        <span className="font-medium text-blue-600">
          {uploading ? "Uploading..." : "Choose a CSV or Excel file"}
        </span>

        <input
          className="sr-only"
          type="file"
          accept=".csv,.xls,.xlsx"
          disabled={uploading}
          onChange={(event) => {
            void uploadFile(event.target.files?.[0]);
            event.currentTarget.value = "";
          }}
        />
      </label>

      <p className="mt-2 text-sm text-gray-500">
        {uploading
          ? "Please wait while your file is uploading..."
          : "Upload an Excel or CSV file to analyze your data."}
      </p>

      {error && (
        <p className="mt-3 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}

// Main Application
function App() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedFile, setSelectedFile] =
    useState<UploadedFile | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeTab, setActiveTab] =
    useState<"upload" | "data" | "chat">("upload");

  const [isLoading, setIsLoading] = useState(false);

  // Handle successful file upload
  const handleFileUpload = (file: UploadedFile) => {
    setUploadedFiles((prev) => [...prev, file]);
    setSelectedFile(file);
    setActiveTab("data");
    setIsLoading(false);

    const welcomeMessage: ChatMessage = {
      id: Date.now().toString(),
      type: "assistant",
      content: `Your file "${file.name}" was uploaded successfully. It contains ${file.summary.rows} rows and ${file.summary.columns} columns. You can now ask questions about your data.`,
      timestamp: new Date(),
    };

    setChatMessages([welcomeMessage]);
  };

  // Send question to FastAPI backend
  const handleChatMessage = async (message: string) => {
    if (!selectedFile?.id || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: "user",
      content: message,
      timestamp: new Date(),
    };

    setChatMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/query`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          file_id: selectedFile.id,
          query: message,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Unable to process your question."
        );
      }

      const insights: string[] = [];

      if (result.sql) {
        insights.push(`SQL executed: ${result.sql}`);
      }

      if (typeof result.rows_returned === "number") {
        insights.push(`Rows returned: ${result.rows_returned}`);
      }

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content:
          result.answer || "Your query was executed successfully.",
        timestamp: new Date(),
        data: {
          chart:
            typeof result.chart === "string"
              ? result.chart
              : undefined,
          table: Array.isArray(result.table)
            ? result.table
            : [],
          insights,
        },
      };

      setChatMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Chat API error:", error);

      const errorMessage: ChatMessage = {
        id: (Date.now() + 2).toString(),
        type: "assistant",
        content:
          error instanceof Error
            ? `Sorry, I couldn't process your question. ${error.message}`
            : "Something went wrong while processing your question.",
        timestamp: new Date(),
      };

      setChatMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden" >
      <Header />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          files={uploadedFiles}
          selectedFile={selectedFile}
          onFileSelect={(file) => {
            setSelectedFile(file);
            setChatMessages([]);
          }}
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
        />

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto p-6">
          {activeTab === "upload" && (
            <div className="max-w-4xl mx-auto">
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  Upload Your Data
                </h1>

                <p className="text-gray-600">
                  Upload an Excel or CSV file to analyze your data.
                </p>
              </div>

              <FileUpload onFileUpload={handleFileUpload} />
            </div>
          )}

          {activeTab === "data" && selectedFile && (
            <div className="max-w-6xl mx-auto">
              <DataPreview file={selectedFile} />
            </div>
          )}

          {activeTab === "chat" && selectedFile && (
            <div className="max-w-4xl mx-auto h-full">
              <ChatInterface
                messages={chatMessages}
                onSendMessage={handleChatMessage}
                selectedFile={selectedFile}
                isLoading={isLoading}
              />
            </div>
          )}

          {activeTab === "chat" && !selectedFile && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Database className="h-16 w-16 text-gray-300 mx-auto mb-4" />

                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No Data Selected
                </h3>

                <p className="text-gray-500">
                  Upload and select a file to start chatting.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
