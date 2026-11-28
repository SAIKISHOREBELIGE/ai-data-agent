
import os
import io
import re
import uuid
import json
import base64
import logging

from datetime import datetime, timezone
from typing import Dict, Any

import pandas as pd
import duckdb
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv


# ============================================================
# 1. CONFIGURATION
# ============================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Load environment variables from backend/.env
load_dotenv(os.path.join(BASE_DIR, ".env"))

# AI provider configuration
AI_PROVIDER = os.getenv("AI_PROVIDER", "ollama").lower()

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

STORAGE_DIR = os.path.join(BASE_DIR, "storage")
META_PATH = os.path.join(STORAGE_DIR, "metadata.json")

os.makedirs(STORAGE_DIR, exist_ok=True)

logging.basicConfig(level=logging.INFO)

logger = logging.getLogger("ai-data-agent")


# ============================================================
# 2. FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="AI Data Agent API",
    description="Upload Excel/CSV files and analyze data using AI.",
    version="1.0.0"
)

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# 3. METADATA FUNCTIONS
# ============================================================

def load_metadata() -> Dict[str, Any]:
    """
    Load uploaded file metadata from metadata.json.
    """

    if not os.path.exists(META_PATH):
        return {}

    try:
        with open(META_PATH, "r", encoding="utf-8") as f:
            metadata = json.load(f)

        if isinstance(metadata, dict):
            return metadata

        return {}

    except Exception:
        logger.exception("Failed to load metadata")
        return {}


def save_metadata(meta: Dict[str, Any]):
    """
    Save uploaded file metadata.
    """

    try:
        with open(META_PATH, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2, default=str)

    except Exception:
        logger.exception("Failed to save metadata")
        raise


# ============================================================
# 4. DATA CLEANING FUNCTIONS
# ============================================================

def sanitize_columns(df: pd.DataFrame) -> pd.DataFrame:
    """
    Clean column names.

    Example:
    First Name -> First_Name
    Age (Years) -> Age_Years
    """

    columns = []
    used_names = set()

    for i, column in enumerate(df.columns):

        if (
            column is None
            or (
                isinstance(column, float)
                and pd.isna(column)
            )
            or str(column).strip() == ""
        ):
            name = f"unnamed_{i}"

        else:
            name = str(column).strip()

            name = name.replace(" ", "_")
            name = name.replace("(", "")
            name = name.replace(")", "")

        # Avoid duplicate column names
        original_name = name
        counter = 1

        while name in used_names:
            name = f"{original_name}_{counter}"
            counter += 1

        used_names.add(name)
        columns.append(name)

    df.columns = columns

    return df


def convert_numeric_columns(df: pd.DataFrame) -> pd.DataFrame:
    """
    Convert columns containing numeric values
    without unnecessarily changing text columns.
    """

    for column in df.columns:

        try:
            original = df[column]

            converted = pd.to_numeric(
                original,
                errors="coerce"
            )

            original_non_null = original.notna().sum()
            converted_non_null = converted.notna().sum()

            if (
                original_non_null > 0
                and converted_non_null == original_non_null
            ):
                df[column] = converted

        except Exception:
            logger.warning(
                "Could not convert column %s to numeric",
                column
            )

    return df


def df_summary(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Generate dataset information.
    """

    rows, columns = df.shape

    types = {
        column: str(df[column].dtype)
        for column in df.columns
    }

    return {
        "rows": rows,
        "columns": columns,
        "types": types
    }


# ============================================================
# 5. HOME ENDPOINT
# ============================================================

@app.get("/")
def home():

    return {
        "message": "AI Data Agent API is running",
        "status": "success",
        "docs": "/docs"
    }


# ============================================================
# 6. UPLOAD EXCEL / CSV FILE
# ============================================================

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is missing."
        )

    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in (".xlsx", ".xls", ".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only .xlsx, .xls and .csv files are supported."
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty."
        )

    bio = io.BytesIO(contents)

    # Read uploaded file
    try:

        if ext == ".csv":

            df = pd.read_csv(bio)

        else:

            df = pd.read_excel(
                bio,
                sheet_name=0
            )

    except Exception as e:

        logger.exception("File parsing failed")

        raise HTTPException(
            status_code=400,
            detail=f"Failed to parse file: {str(e)}"
        )

    if df.empty or len(df.columns) == 0:

        raise HTTPException(
            status_code=400,
            detail="The uploaded file contains no usable data."
        )

    # Clean data
    df = sanitize_columns(df)

    df.dropna(
        axis=0,
        how="all",
        inplace=True
    )

    df.reset_index(
        drop=True,
        inplace=True
    )

    df = convert_numeric_columns(df)

    # Generate unique file ID
    file_id = str(uuid.uuid4())

    # Save dataset
    parquet_path = os.path.join(
        STORAGE_DIR,
        f"{file_id}.parquet"
    )

    csv_path = os.path.join(
        STORAGE_DIR,
        f"{file_id}.csv"
    )

    try:

        df.to_parquet(
            parquet_path,
            index=False
        )

        stored_path = parquet_path

    except Exception:

        logger.warning(
            "Parquet storage failed. Using CSV fallback."
        )

        try:

            df.to_csv(
                csv_path,
                index=False
            )

            stored_path = csv_path

        except Exception as e:

            logger.exception("Dataset storage failed")

            raise HTTPException(
                status_code=500,
                detail=f"Failed to store dataset: {str(e)}"
            )

    # Generate metadata
    summary = df_summary(df)

    meta = load_metadata()

    meta[file_id] = {
        "id": file_id,
        "filename": file.filename,
        "path": os.path.basename(stored_path),
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "summary": summary
    }

    save_metadata(meta)

    logger.info(
        "File uploaded successfully: %s",
        file.filename
    )

    # Send preview to frontend
    preview = (
        df.head(5)
        .fillna("")
        .values
        .tolist()
    )

    return {
        "status": "ok",
        "file_id": file_id,
        "filename": file.filename,
        "summary": summary,
        "columns": df.columns.tolist(),
        "preview": preview
    }


# ============================================================
# 7. LIST UPLOADED FILES
# ============================================================

@app.get("/files")
def list_files():

    meta = load_metadata()

    return {
        "files": list(meta.values())
    }


# ============================================================
# 8. QUERY REQUEST MODEL
# ============================================================

class QueryIn(BaseModel):

    file_id: str
    query: str


# ============================================================
# 9. LOAD DATASET
# ============================================================

def load_dataset(file_id: str) -> pd.DataFrame:
    """
    Load uploaded dataset using its file ID.
    """

    meta = load_metadata()

    if file_id not in meta:

        raise HTTPException(
            status_code=404,
            detail="file_id not found. Please upload the file again."
        )

    file_info = meta[file_id]

    # Handle old metadata records
    if not isinstance(file_info, dict) or not file_info.get("path"):

        raise HTTPException(
            status_code=404,
            detail="This is an old or invalid file record. Please upload the file again."
        )

    filename = os.path.basename(file_info["path"])

    path = os.path.join(
        STORAGE_DIR,
        filename
    )

    if not os.path.isfile(path):

        raise HTTPException(
            status_code=404,
            detail="Dataset file not found in storage. Please upload again."
        )

    try:

        if path.endswith(".parquet"):

            df = pd.read_parquet(path)

        elif path.endswith(".csv"):

            df = pd.read_csv(path)

        else:

            raise ValueError("Unsupported stored file format.")

        return df

    except Exception as e:

        logger.exception("Dataset loading failed")

        raise HTTPException(
            status_code=500,
            detail=f"Failed to load dataset: {str(e)}"
        )




def call_ai_model(prompt: str) -> str:
    """Call the configured AI provider: Ollama locally or Gemini online."""

    if AI_PROVIDER == "ollama":
        payload = {
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False,
            "options": {"temperature": 0}
        }

        request = Request(
            f"{OLLAMA_URL}/api/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        try:
            with urlopen(request, timeout=180) as response:
                result = json.loads(response.read().decode("utf-8"))

            answer = result.get("response", "").strip()

        except HTTPError as e:
            details = e.read().decode("utf-8", errors="replace")
            logger.exception("Ollama HTTP request failed")
            raise RuntimeError(f"Ollama error: {details}")

        except (URLError, TimeoutError) as e:
            logger.exception("Ollama connection failed")
            raise RuntimeError(f"Could not connect to Ollama: {e}")

    elif AI_PROVIDER == "gemini":
        if not GEMINI_API_KEY:
            raise RuntimeError("GEMINI_API_KEY is not configured.")

        payload = {
            "model": GEMINI_MODEL,
            "input": prompt
        }

        request = Request(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": GEMINI_API_KEY
            },
            method="POST"
        )

        try:
            with urlopen(request, timeout=120) as response:
                result = json.loads(response.read().decode("utf-8"))

            answer = result.get("output_text", "").strip()

            if not answer:
                output_parts = []

                for step in result.get("steps", []):
                    if step.get("type") == "model_output":
                        for item in step.get("content", []):
                            if item.get("type") == "text":
                                output_parts.append(item.get("text", ""))

                answer = "\n".join(output_parts).strip()

        except HTTPError as e:
            details = e.read().decode("utf-8", errors="replace")
            logger.exception("Gemini HTTP request failed")
            raise RuntimeError(f"Gemini API error: {details}")

        except (URLError, TimeoutError) as e:
            logger.exception("Gemini connection failed")
            raise RuntimeError(f"Could not connect to Gemini: {e}")

    else:
        raise RuntimeError(
            f"Unsupported AI_PROVIDER: {AI_PROVIDER}"
        )

    if not answer:
        raise RuntimeError(f"{AI_PROVIDER} returned an empty response.")

    return answer


def generate_sql_with_ollama(
    question: str,
    columns: Dict[str, str]
) -> str:
    """Convert natural-language questions into DuckDB SQL."""

    cols_text = "\n".join(
        [f"- {column}: {dtype}" for column, dtype in columns.items()]
    )

    prompt = f"""
You are an expert SQL assistant.

Convert the user's question into exactly one valid DuckDB SELECT query.

Table name: data

Available columns and data types:
{cols_text}

Rules:
1. Return only SQL inside <SQL> and </SQL> tags.
2. Generate only SELECT queries.
3. Use exact column names. Quote column names with double quotes when needed.
4. Use COUNT(*) for counting records.
5. Use AVG() for averages.
6. Use SUM() for totals.
7. Use MAX() and MIN() for highest and lowest values.
8. Do not invent columns.
9. Do not use LIMIT for aggregate queries unless requested.
10. Do not generate INSERT, UPDATE, DELETE, DROP, CREATE or ALTER.
11. Return no explanation or Markdown.

User question:
{question}

Return exactly:
<SQL>SELECT ...</SQL>
"""

    text_response = call_ai_model(prompt)
    logger.info("Raw AI response: %s", text_response[:500])

    match = re.search(
        r"<SQL>\s*(.*?)\s*</SQL>",
        text_response,
        flags=re.S | re.I
    )

    if match:
        sql = match.group(1).strip()
    else:
        cleaned = re.sub(
            r"```\s*(?:sql)?",
            "",
            text_response,
            flags=re.I
        )
        cleaned = cleaned.replace("```", "").strip()

        match = re.search(
            r"\bSELECT\b[\s\S]*",
            cleaned,
            flags=re.I
        )

        if not match:
            raise ValueError(
                "AI did not return a valid SELECT query. "
                f"Response: {text_response[:300]}"
            )

        sql = match.group(0).strip()

    sql = sql.strip().rstrip(";").strip()

    if not sql:
        raise ValueError("AI returned empty SQL.")

    logger.info("AI generated SQL: %s", sql)

    return sql



# ============================================================
# DATA FILTERING ENDPOINT
# ============================================================

class FilterRequest(BaseModel):
    file_id: str
    filters: list[Dict[str, Any]] = Field(default_factory=list)
    match: str = "AND"
    page: int = 1
    page_size: int = 10


@app.post("/filter")
def filter_dataset(request: FilterRequest):

    if request.page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be greater than zero."
        )

    if not 1 <= request.page_size <= 100:
        raise HTTPException(
            status_code=400,
            detail="Page size must be between 1 and 100."
        )

    if request.match.upper() not in ("AND", "OR"):
        raise HTTPException(
            status_code=400,
            detail="Match must be AND or OR."
        )

    df = load_dataset(request.file_id)

    conditions = []

    allowed_operators = {
        "equals",
        "not_equals",
        "greater_than",
        "less_than",
        "greater_equal",
        "less_equal",
        "contains",
        "starts_with",
        "between",
        "is_empty",
        "is_not_empty"
    }

    for item in request.filters:

        column = item.get("column")
        operator = item.get("operator")
        value = item.get("value")
        value2 = item.get("value2")

        if column not in df.columns:
            raise HTTPException(
                status_code=400,
                detail=f"Column '{column}' does not exist."
            )

        if operator not in allowed_operators:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported filter operator: {operator}"
            )

        series = df[column]
        operator_mask = None

        try:

            if operator == "is_empty":
                operator_mask = (
                    series.isna()
                    | series.astype(str).str.strip().eq("")
                )

            elif operator == "is_not_empty":
                operator_mask = (
                    series.notna()
                    & series.astype(str).str.strip().ne("")
                )

            elif operator in (
                "greater_than",
                "less_than",
                "greater_equal",
                "less_equal",
                "between"
            ):

                numeric_series = pd.to_numeric(
                    series,
                    errors="coerce"
                )

                if value is None or str(value).strip() == "":
                    raise ValueError("Please enter a filter value.")

                numeric_value = float(value)

                if operator == "greater_than":
                    operator_mask = numeric_series > numeric_value

                elif operator == "less_than":
                    operator_mask = numeric_series < numeric_value

                elif operator == "greater_equal":
                    operator_mask = numeric_series >= numeric_value

                elif operator == "less_equal":
                    operator_mask = numeric_series <= numeric_value

                elif operator == "between":

                    if value2 is None or str(value2).strip() == "":
                        raise ValueError(
                            "Please enter both values for Between."
                        )

                    numeric_value2 = float(value2)

                    operator_mask = numeric_series.between(
                        min(numeric_value, numeric_value2),
                        max(numeric_value, numeric_value2)
                    )

            elif operator == "equals":

                if pd.api.types.is_numeric_dtype(series):
                    operator_mask = (
                        pd.to_numeric(series, errors="coerce")
                        == float(value)
                    )
                else:
                    operator_mask = (
                        series.astype(str).str.strip().str.casefold()
                        == str(value).strip().casefold()
                    )

            elif operator == "not_equals":

                if pd.api.types.is_numeric_dtype(series):
                    operator_mask = (
                        pd.to_numeric(series, errors="coerce")
                        != float(value)
                    )
                else:
                    operator_mask = (
                        series.astype(str).str.strip().str.casefold()
                        != str(value).strip().casefold()
                    )

            elif operator == "contains":

                operator_mask = series.astype(str).str.contains(
                    str(value),
                    case=False,
                    na=False,
                    regex=False
                )

            elif operator == "starts_with":

                operator_mask = series.astype(str).str.casefold().str.startswith(
                    str(value).casefold(),
                    na=False
                )

            conditions.append(
                operator_mask.fillna(False)
            )

        except (ValueError, TypeError) as error:

            raise HTTPException(
                status_code=400,
                detail=f"Invalid filter for '{column}': {str(error)}"
            )

    # Combine all filter conditions
    if conditions:

        if request.match.upper() == "AND":
            final_mask = conditions[0]

            for condition in conditions[1:]:
                final_mask = final_mask & condition

        else:
            final_mask = conditions[0]

            for condition in conditions[1:]:
                final_mask = final_mask | condition

        filtered_df = df[final_mask].copy()

    else:
        filtered_df = df.copy()

    total_rows = len(filtered_df)

    total_pages = max(
        1,
        (total_rows + request.page_size - 1)
        // request.page_size
    )

    if request.page > total_pages:
        raise HTTPException(
            status_code=404,
            detail="Requested page does not exist."
        )

    start = (request.page - 1) * request.page_size

    page_df = filtered_df.iloc[
        start:start + request.page_size
    ].copy()

    page_df = page_df.astype(object).where(
        pd.notna(page_df),
        None
    )

    return {
        "status": "success",
        "columns": df.columns.tolist(),
        "rows": page_df.to_dict(orient="records"),
        "total_rows": total_rows,
        "page": request.page,
        "page_size": request.page_size,
        "total_pages": total_pages
    }


# ============================================================
# 11. VALIDATE GENERATED SQL
# ============================================================

def validate_sql(sql: str) -> str:

    """
    Allow only a single SELECT query.
    """

    if not sql or not sql.strip():

        raise ValueError("Generated SQL is empty.")

    sql = sql.strip()

    # Must start with SELECT
    if not re.match(
        r"^SELECT\b",
        sql,
        flags=re.I
    ):

        raise ValueError(
            "Only SELECT queries are allowed."
        )

    # Block multiple SQL statements
    if ";" in sql:

        raise ValueError(
            "Multiple SQL statements are not allowed."
        )

    # Block SQL comments
    if "--" in sql or "/*" in sql or "*/" in sql:

        raise ValueError(
            "SQL comments are not allowed."
        )

    forbidden_keywords = [
        "INSERT",
        "UPDATE",
        "DELETE",
        "CREATE",
        "ALTER",
        "DROP",
        "TRUNCATE",
        "COPY",
        "ATTACH",
        "DETACH",
        "INSTALL",
        "LOAD",
        "EXPORT",
        "IMPORT",
        "PRAGMA",
        "CALL",
        "EXECUTE",
        "SET",
        "RESET",
        "VACUUM"
    ]

    pattern = r"\b(" + "|".join(forbidden_keywords) + r")\b"

    if re.search(
        pattern,
        sql,
        flags=re.I
    ):

        raise ValueError(
            "Generated SQL contains a forbidden operation."
        )

    return sql


# ============================================================
# 12. EXECUTE SQL USING DUCKDB
# ============================================================

def execute_sql(
    sql: str,
    df: pd.DataFrame
) -> pd.DataFrame:

    """
    Execute the validated SQL query against uploaded data.
    """

    con = None

    try:

        con = duckdb.connect(
            database=":memory:"
        )

        con.register(
            "data",
            df
        )

        result_df = con.execute(sql).df()

        return result_df

    except Exception:

        logger.exception("DuckDB SQL execution failed")

        raise

    finally:

        if con is not None:

            con.close()


# ============================================================
# 13. GENERATE CHART
# ============================================================

def generate_chart(result_df: pd.DataFrame):

    """
    Generate a simple chart from numeric query results.
    """

    if result_df.empty:

        return None

    numeric_columns = result_df.select_dtypes(
        include=["number"]
    ).columns.tolist()

    if not numeric_columns:

        return None

    chart_b64 = None

    try:

        column = numeric_columns[0]

        plot_df = result_df[[column]].head(20)

        plt.figure(
            figsize=(7, 4)
        )

        plt.bar(
            range(len(plot_df)),
            plot_df[column]
        )

        plt.title(column)

        plt.xlabel("Records")

        plt.ylabel(column)

        plt.xticks(
            rotation=45,
            ha="right"
        )

        plt.tight_layout()

        buffer = io.BytesIO()

        plt.savefig(
            buffer,
            format="png",
            bbox_inches="tight"
        )

        plt.close()

        buffer.seek(0)

        chart_b64 = (
            "data:image/png;base64,"
            + base64.b64encode(buffer.read()).decode("utf-8")
        )

        buffer.close()

    except Exception:

        logger.exception("Chart generation failed")

        chart_b64 = None

        plt.close("all")

    return chart_b64


# ============================================================
# 14. GENERATE NATURAL LANGUAGE ANSWER
# ============================================================

def generate_answer(question, sql, result_df):
    """
    Generate a clear answer from the actual DuckDB query result.
    No OpenAI API call is required.
    """

    if result_df.empty:
        return "No matching records were found in your uploaded dataset."

    # Single value result, such as COUNT, SUM, AVG, MIN or MAX
    if result_df.shape == (1, 1):
        value = result_df.iloc[0, 0]
        column_name = str(result_df.columns[0])

        if re.search(r"\bCOUNT\s*\(", sql, re.IGNORECASE):
            return (
                f"There are {int(value):,} records matching your question."
            )

        return f"The result is {value} ({column_name})."

    # Single row with multiple columns
    if len(result_df) == 1:
        details = result_df.iloc[0].to_dict()
        return f"Here is the result: {details}"

    # Multiple rows
    return (
        f"Your query returned {len(result_df):,} matching records. "
        "The results are displayed in the table below."
    )


# ============================================================
# 15. MAIN QUERY ENDPOINT
# ============================================================

@app.post("/query")
def query(q: QueryIn):

    """
    Main AI Data Agent query workflow.

    1. Validate request.
    2. Load uploaded dataset.
    3. Generate SQL using the local Ollama model.
    4. Validate SQL.
    5. Execute SQL using DuckDB.
    6. Generate answer.
    7. Generate chart.
    8. Return results to frontend.
    """

    if not q.file_id.strip():

        raise HTTPException(
            status_code=400,
            detail="file_id is required."
        )

    if not q.query.strip():

        raise HTTPException(
            status_code=400,
            detail="Please enter a question about your data."
        )

    # Step 1: Load dataset
    df = load_dataset(q.file_id)

    # Step 2: Get dataset schema
    columns = {
        column: str(df[column].dtype)
        for column in df.columns
    }

    # Step 3: Generate SQL
    try:

        sql_text = generate_sql_with_ollama(
            q.query,
            columns
        )

    except Exception as e:

        logger.exception(
            "AI SQL generation failed"
        )

        raise HTTPException(
            status_code=502,
            detail=f"AI SQL generation failed: {str(e)}"
        )

    # Step 4: Validate SQL
    try:

        used_sql = validate_sql(sql_text)

    except Exception as e:

        logger.exception(
            "SQL validation failed"
        )

        raise HTTPException(
            status_code=400,
            detail=f"SQL validation failed: {str(e)}"
        )

    # Step 5: Execute SQL
    try:

        result_df = execute_sql(
            used_sql,
            df
        )

    except Exception as e:

        logger.exception(
            "SQL execution failed"
        )

        raise HTTPException(
            status_code=400,
            detail=f"SQL execution failed: {str(e)}"
        )

    # Step 6: Prepare table
    table = (
        result_df
        .astype(object)
        .where(pd.notna(result_df), "")
        .to_dict(orient="records")
    )

    # Step 7: Generate readable answer
    text_answer = generate_answer(
        q.query,
        used_sql,
        result_df
    )

    # Step 8: Generate chart
    chart_b64 = generate_chart(
        result_df
    )

    # Step 9: Return response
    return {
        "status": "success",
        "answer": text_answer,
        "sql": used_sql,
        "table": table,
        "chart": chart_b64,
        "rows_returned": len(result_df),
        "columns": result_df.columns.tolist()
    }


# 16. APPLICATION STATUS

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "AI Data Agent",
        "ai_provider": AI_PROVIDER,
        "ai_configured": (
            bool(OLLAMA_MODEL and OLLAMA_URL)
            if AI_PROVIDER == "ollama"
            else bool(GEMINI_API_KEY)
            if AI_PROVIDER == "gemini"
            else False
        )
    }
