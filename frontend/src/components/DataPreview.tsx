
import React from "react";

interface FileData {
  name: string;
  columns: string[];
  preview: any[][];
}

interface DataPreviewProps {
  file: FileData;
}

const DataPreview: React.FC<DataPreviewProps> = ({ file }) => {
  // ensure sampleCols is always typed
  const sampleCols: string[] = file.columns || [];
  const previewData: any[][] = file.preview || [];

  return (
    <div className="p-4 border rounded bg-white shadow-sm mt-4">
      <h2 className="text-lg font-semibold mb-2">Preview: {file.name}</h2>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse border">
          <thead>
            <tr>
              {sampleCols.slice(0, 8).map((c: string, idx: number) => (
                <th
                  key={idx}
                  className="text-left p-2 border-b text-sm bg-gray-100"
                >
                  {c || `Column ${idx + 1}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewData.slice(0, 5).map((row, rIdx) => (
              <tr key={rIdx}>
                {row.slice(0, 8).map((val, cIdx) => (
                  <td key={cIdx} className="p-2 border-b text-sm">
                    {val !== null && val !== undefined ? String(val) : ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataPreview;
