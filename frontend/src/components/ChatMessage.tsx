
import React from "react";
import {
  User,
  Bot,
  BarChart3,
  Table,
  Lightbulb,
} from "lucide-react";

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

interface ChatMessageProps {
  message: ChatMessage;
}

export const ChatMessageComponent: React.FC<ChatMessageProps> = ({
  message,
}) => {
  const formatTime = (date: Date) =>
    new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const chartValue = message.data?.chart;

  const chartSrc = chartValue
    ? chartValue.startsWith("data:image")
      ? chartValue
      : `data:image/png;base64,${chartValue}`
    : undefined;

  const table = message.data?.table ?? [];

  const tableColumns =
    table.length > 0 ? Object.keys(table[0]) : [];

  return (
    <div
      className={`flex items-start space-x-3 ${
        message.type === "user"
          ? "flex-row-reverse space-x-reverse"
          : ""
      }`}
    >
      {/* Avatar */}
      <div
        className={`p-2 rounded-lg ${
          message.type === "user"
            ? "bg-blue-600"
            : "bg-blue-100"
        }`}
      >
        {message.type === "user" ? (
          <User className="h-5 w-5 text-white" />
        ) : (
          <Bot className="h-5 w-5 text-blue-600" />
        )}
      </div>

      {/* Message */}
      <div
        className={`flex-1 min-w-0 max-w-3xl ${
          message.type === "user" ? "text-right" : ""
        }`}
      >
        <div
          className={`rounded-lg px-4 py-2 ${
            message.type === "user"
              ? "bg-blue-600 text-white"
              : "bg-gray-100 text-gray-900"
          }`}
        >
          <p className="whitespace-pre-wrap break-words">
            {message.content}
          </p>
        </div>

        <p className="text-xs text-gray-500 mt-1">
          {formatTime(message.timestamp)}
        </p>

        {/* Assistant response data */}
        {message.type === "assistant" && message.data && (
          <div className="mt-4 space-y-4">
            {/* Backend-generated chart */}
            {chartSrc && (
              <div className="bg-white border rounded-lg p-4 shadow-sm">
                <div className="flex items-center space-x-2 mb-3">
                  <BarChart3 className="h-5 w-5 text-blue-600" />
                  <h4 className="font-medium text-gray-900">
                    Data Visualization
                  </h4>
                </div>

                <img
                  src={chartSrc}
                  alt="Data visualization"
                  className="w-full h-auto max-h-96 object-contain"
                />
              </div>
            )}

            {/* Query result table */}
            {message.data.table !== undefined && (
              <div className="bg-white border rounded-lg p-4 shadow-sm">
                <div className="flex items-center space-x-2 mb-3">
                  <Table className="h-5 w-5 text-green-600" />
                  <h4 className="font-medium text-gray-900">
                    Query Results
                  </h4>
                </div>

                {table.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-gray-50">
                          {tableColumns.map((column) => (
                            <th
                              key={column}
                              className="text-left py-3 px-4 font-medium text-gray-700 whitespace-nowrap"
                            >
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {table.map((row, index) => (
                          <tr
                            key={index}
                            className={
                              index % 2 === 0
                                ? "bg-white"
                                : "bg-gray-50"
                            }
                          >
                            {tableColumns.map((column) => (
                              <td
                                key={column}
                                className="py-3 px-4 border-b border-gray-100 whitespace-nowrap"
                              >
                                {row[column] === null ||
                                row[column] === undefined
                                  ? ""
                                  : String(row[column])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    No rows were returned by this query.
                  </p>
                )}
              </div>
            )}

            {/* SQL and query details */}
            {message.data.insights &&
              message.data.insights.length > 0 && (
                <div className="bg-white border rounded-lg p-4 shadow-sm">
                  <div className="flex items-center space-x-2 mb-3">
                    <Lightbulb className="h-5 w-5 text-orange-600" />
                    <h4 className="font-medium text-gray-900">
                      Query Details
                    </h4>
                  </div>

                  <ul className="space-y-2">
                    {message.data.insights.map((insight, index) => (
                      <li
                        key={index}
                        className="text-sm text-gray-700 break-words"
                      >
                        {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
};
