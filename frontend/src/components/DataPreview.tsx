
import React, { useEffect, useState } from "react";

interface FilterCondition {
  id: number;
  column: string;
  operator: string;
  value: string;
  value2: string;
}

interface DataPreviewProps {
  file: {
    id: string;
    name: string;
    columns: string[];
    summary: {
      rows: number;
      columns: number;
    };
  };
}

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
const PAGE_SIZE = 10;

const operators = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Does not equal" },
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
  { value: "greater_equal", label: "Greater than or equal" },
  { value: "less_equal", label: "Less than or equal" },
  { value: "between", label: "Between" },
  { value: "contains", label: "Contains" },
  { value: "starts_with", label: "Starts with" },
  { value: "is_empty", label: "Is empty" },
  { value: "is_not_empty", label: "Is not empty" },
];

const DataPreview: React.FC<DataPreviewProps> = ({ file }) => {
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [conditions, setConditions] = useState<FilterCondition[]>([]);
  const [appliedFilters, setAppliedFilters] = useState<FilterCondition[]>([]);
  const [match, setMatch] = useState("AND");

  const [page, setPage] = useState(1);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadData = async (
    currentPage: number,
    filters: FilterCondition[],
    matchType: string
  ) => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/filter`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          file_id: file.id,
          filters: filters.map((filter) => ({
            column: filter.column,
            operator: filter.operator,
            value: filter.value,
            value2: filter.value2,
          })),
          match: matchType,
          page: currentPage,
          page_size: PAGE_SIZE,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Unable to filter your data."
        );
      }

      setRows(result.rows || []);
      setTotalRows(result.total_rows || 0);
      setTotalPages(result.total_pages || 1);
      setPage(result.page || currentPage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setConditions([]);
    setAppliedFilters([]);
    setMatch("AND");
    setPage(1);
    setRows([]);
    setTotalRows(0);

    void loadData(1, [], "AND");
  }, [file.id]);

  useEffect(() => {
    void loadData(page, appliedFilters, match);
  }, [page, appliedFilters, match]);

  const addCondition = () => {
    if (!file.columns.length) return;

    setConditions((previous) => [
      ...previous,
      {
        id: Date.now() + Math.random(),
        column: file.columns[0],
        operator: "equals",
        value: "",
        value2: "",
      },
    ]);
  };

  const updateCondition = (
    id: number,
    key: keyof FilterCondition,
    value: string
  ) => {
    setConditions((previous) =>
      previous.map((condition) =>
        condition.id === id
          ? { ...condition, [key]: value }
          : condition
      )
    );
  };

  const removeCondition = (id: number) => {
    setConditions((previous) =>
      previous.filter((condition) => condition.id !== id)
    );
  };

  const applyFilters = () => {
    const invalid = conditions.some((condition) => {
      if (
        condition.operator === "is_empty" ||
        condition.operator === "is_not_empty"
      ) {
        return false;
      }

      if (!condition.value.trim()) return true;

      if (
        condition.operator === "between" &&
        !condition.value2.trim()
      ) {
        return true;
      }

      return false;
    });

    if (invalid) {
      setError("Please enter all required filter values.");
      return;
    }

    setError("");
    setAppliedFilters([...conditions]);
    setPage(1);
  };

  const clearFilters = () => {
    setConditions([]);
    setAppliedFilters([]);
    setMatch("AND");
    setError("");
    setPage(1);
  };

  const hasFilters = appliedFilters.length > 0;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">

      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            Data Preview
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {file.name}
          </p>
        </div>

        <div className="text-sm text-gray-600">
          {totalRows} matching records
        </div>
      </div>

      {/* Filter builder */}
      <div className="border border-gray-200 rounded-xl p-4 mb-6 bg-gray-50">

        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div>
            <h3 className="font-semibold text-gray-900">
              Filter your data
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Show only records matching your conditions.
            </p>
          </div>

          <button
            type="button"
            onClick={addCondition}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
          >
            + Add filter
          </button>
        </div>

        {conditions.length > 1 && (
          <div className="mb-4 flex items-center gap-3">
            <label className="text-sm text-gray-700">
              Match conditions:
            </label>

            <select
              value={match}
              onChange={(e) => setMatch(e.target.value)}
              className="border rounded-lg px-3 py-2 bg-white text-sm"
            >
              <option value="AND">All conditions (AND)</option>
              <option value="OR">Any condition (OR)</option>
            </select>
          </div>
        )}

        <div className="space-y-3">
          {conditions.map((condition) => (
            <div
              key={condition.id}
              className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center"
            >
              <select
                value={condition.column}
                onChange={(e) =>
                  updateCondition(condition.id, "column", e.target.value)
                }
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
              >
                {file.columns.map((column) => (
                  <option key={column} value={column}>
                    {column}
                  </option>
                ))}
              </select>

              <select
                value={condition.operator}
                onChange={(e) =>
                  updateCondition(condition.id, "operator", e.target.value)
                }
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
              >
                {operators.map((operator) => (
                  <option key={operator.value} value={operator.value}>
                    {operator.label}
                  </option>
                ))}
              </select>

              {condition.operator === "is_empty" ||
              condition.operator === "is_not_empty" ? (
                <div className="text-sm text-gray-500 px-2">
                  No value required
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={condition.value}
                    onChange={(e) =>
                      updateCondition(condition.id, "value", e.target.value)
                    }
                    placeholder={
                      condition.operator === "between"
                        ? "Minimum"
                        : "Enter value"
                    }
                    className="w-full min-w-0 border rounded-lg px-3 py-2 text-sm"
                  />

                  {condition.operator === "between" && (
                    <input
                      type="text"
                      value={condition.value2}
                      onChange={(e) =>
                        updateCondition(
                          condition.id,
                          "value2",
                          e.target.value
                        )
                      }
                      placeholder="Maximum"
                      className="w-full min-w-0 border rounded-lg px-3 py-2 text-sm"
                    />
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => removeCondition(condition.id)}
                className="text-red-600 hover:text-red-800 text-sm text-left px-2"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          <button
            type="button"
            onClick={applyFilters}
            disabled={loading}
            className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            Apply filters
          </button>

          <button
            type="button"
            onClick={clearFilters}
            disabled={loading}
            className="px-5 py-2 border border-gray-300 rounded-lg text-sm hover:bg-white disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
      </div>

      {/* Active filter information */}
      {hasFilters && (
        <p className="text-sm text-blue-700 mb-4">
          {appliedFilters.length} filter(s) applied using {match}.
        </p>
      )}

      {/* Error */}
      {error && (
        <p className="text-sm text-red-600 mb-4">{error}</p>
      )}

      {/* Results table */}
      <div className="overflow-x-auto border rounded-lg">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100">
            <tr>
              {file.columns.map((column) => (
                <th
                  key={column}
                  className="text-left px-4 py-3 font-semibold text-gray-700 whitespace-nowrap"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={file.columns.length}
                  className="text-center py-8 text-gray-500"
                >
                  Applying filters and loading records...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={file.columns.length}
                  className="text-center py-8 text-gray-500"
                >
                  No matching records found.
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={index}
                  className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}
                >
                  {file.columns.map((column) => (
                    <td
                      key={column}
                      className="px-4 py-3 border-t whitespace-nowrap text-gray-700"
                    >
                      {row[column] === null || row[column] === undefined
                        ? "-"
                        : String(row[column])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
        <p className="text-sm text-gray-600">
          Page {page} of {totalPages} · {totalRows} matching records
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((previous) => previous - 1)}
            className="px-4 py-2 border rounded-lg text-sm disabled:opacity-40"
          >
            Previous
          </button>

          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((previous) => previous + 1)}
            className="px-4 py-2 border rounded-lg text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

export default DataPreview;
