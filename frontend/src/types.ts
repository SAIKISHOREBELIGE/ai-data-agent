// types.ts

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  uploadedAt: Date;

   columns: string[];
  preview: any[][];

  summary: {
    rows: number;
    columns: number;
    dataTypes: Record<string, string>;
  };

  data?: any[][];
}

export interface ChatMessage {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  data?: {
    chart?: {
      data: { [key: string]: any }[];
    };
    table?: Record<string, any>[];
    insights?: string[];
  };
}

export interface AppProps {
  user: {
    id: string;
    name: string;
  };
}

// Component Props
export interface SidebarProps {
  files: UploadedFile[];
  selectedFile: UploadedFile | null;
  onFileSelect: (file: UploadedFile | null) => void;
  activeTab: "upload" | "data" | "chat";
  onTabChange: (tab: "upload" | "data" | "chat") => void;
}

export interface HeaderProps {
  user: {
    id: string;
    name: string;
  };
}

export interface FileUploadProps {
  onUpload: (file: UploadedFile) => void;
}

export interface DataPreviewProps {
  file: UploadedFile;
}

export interface ChatInterfaceProps {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
}
