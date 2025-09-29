
import React from "react";
import * as XLSX from "xlsx";

// Reuse the same UploadedFile interface as App.tsx
interface UploadedFile {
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
  data?: any[];
}

interface FileUploadProps {
  onFileUpload: (file: UploadedFile) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileUpload }) => {
  const handleFileSelect = async (file: File) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const data = event.target?.result;
      if (!data) return;

      // Parse Excel/CSV
      const workbook = XLSX.read(data, { type: "binary" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

      // Extract header + rows
      const columns = (jsonData[0] as string[]) || [];
      const rows = jsonData.slice(1);

      // Take first 5 rows as preview
      const preview = rows.slice(0, 5);

      // Detect data types
      const dataTypes: Record<string, string> = {};
      columns.forEach((col, i) => {
        const sampleValues = rows
          .map((r) => r[i])
          .filter((v) => v !== undefined && v !== null);

        if (sampleValues.length === 0) {
          dataTypes[col] = "unknown";
        } else if (sampleValues.every((v) => typeof v === "number")) {
          dataTypes[col] = "number";
        } else if (sampleValues.every((v) => !isNaN(Date.parse(v)))) {
          dataTypes[col] = "date";
        } else {
          dataTypes[col] = "string";
        }
      });

      // Build UploadedFile object
      const uploadedFile: UploadedFile = {
        id: Date.now().toString(),
        name: file.name,
        size: file.size,
        uploadedAt: new Date(),
        columns,
        preview,
        summary: {
          rows: rows.length,
          columns: columns.length,
          dataTypes,
        },
        data: rows,
      };

      onFileUpload(uploadedFile);
    };

    reader.readAsBinaryString(file);
  };

  return (
    <div className="p-6 border-2 border-dashed rounded-lg bg-white shadow-sm text-center">
      <input
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            handleFileSelect(e.target.files[0]);
          }
        }}
        className="hidden"
        id="file-upload-input"
      />
      <label
        htmlFor="file-upload-input"
        className="cursor-pointer text-blue-600 hover:underline"
      >
        Upload your Excel file
      </label>
      <p className="text-gray-500 text-sm mt-2">
        Supports .xlsx, .xls, and .csv files up to 10MB
      </p>
    </div>
  );
};

export default FileUpload;

