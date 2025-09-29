# backend/main.py
import os
import io
import uuid
import json
import base64
import logging
from datetime import datetime
from typing import Optional, Dict, Any

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import duckdb
import matplotlib.pyplot as plt
import openai
from dotenv import load_dotenv

# load .env if present
BASE_DIR = os.path.dirname(__file__)
load_dotenv(os.path.join(BASE_DIR, ".env"))

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if OPENAI_API_KEY:
    openai.api_key = OPENAI_API_KEY

STORAGE_DIR = os.path.join(BASE_DIR, "storage")
META_PATH = os.path.join(STORAGE_DIR, "metadata.json")
os.makedirs(STORAGE_DIR, exist_ok=True)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ai-data-agent")

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # change in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# metadata format: { file_id: { filename, path, uploaded_at, rows, columns, col_types } }
def load_metadata() -> Dict[str, Any]:
    if os.path.exists(META_PATH):
        try:
            with open(META_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

def save_metadata(meta: Dict[str, Any]):
    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, default=str)

def sanitize_columns(df: pd.DataFrame) -> pd.DataFrame:
    cols = []
    for i, c in enumerate(df.columns):
        if c is None or (isinstance(c, float) and pd.isna(c)) or str(c).strip()=="":
            cols.append(f"unnamed_{i}")
        else:
            # cast to string and replace spaces with _
            nc = str(c).strip().replace(" ", "_").replace("(", "").replace(")", "")
            cols.append(nc)
    df.columns = cols
    return df

def df_summary(df: pd.DataFrame):
    rows, cols = df.shape
    types = {c: str(df[c].dtype) for c in df.columns}
    return {"rows": rows, "columns": cols, "types": types}

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in (".xlsx", ".xls", ".csv"):
        raise HTTPException(status_code=400, detail="Only .xlsx/.xls/.csv supported")

    contents = await file.read()
    bio = io.BytesIO(contents)

    try:
        if ext == ".csv":
            df = pd.read_csv(bio)
        else:
            # read first sheet
            df = pd.read_excel(bio, sheet_name=0)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {e}")

    # basic cleaning
    df = sanitize_columns(df)
    df.dropna(axis=0, how="all", inplace=True)
    df = df.reset_index(drop=True)

    # try converting numeric-like columns
    for c in df.columns:
        try:
            df[c] = pd.to_numeric(df[c], errors="ignore")
        except Exception:
            pass

    file_id = str(uuid.uuid4())
    dest = os.path.join(STORAGE_DIR, f"{file_id}.parquet")
    try:
        df.to_parquet(dest, index=False)
    except Exception:
        # fallback to csv if parquet fails
        df.to_csv(dest + ".csv", index=False)
        dest = dest + ".csv"

    meta = load_metadata()
    meta[file_id] = {
        "id": file_id,
        "filename": file.filename,
        "path": os.path.basename(dest),
        "uploaded_at": datetime.utcnow().isoformat(),
        "summary": df_summary(df),
    }
    save_metadata(meta)
    return {"status": "ok", "file_id": file_id, "summary": meta[file_id]["summary"], "filename": file.filename}

@app.get("/files")
def list_files():
    meta = load_metadata()
    return {"files": list(meta.values())}

class QueryIn(BaseModel):
    file_id: str
    query: str

def generate_sql_with_openai(question: str, columns: Dict[str,str]) -> str:
    """
    Sends a prompt to OpenAI to translate plain text question into SQL.
    The model is instructed to return ONLY the SQL inside <SQL>...</SQL>.
    """
    if not OPENAI_API_KEY:
        raise RuntimeError("OPENAI_API_KEY not configured")

    # prepare schema snippet
    cols_text = "\n".join([f"- {col}: {dtype}" for col, dtype in columns.items()])

    system = (
        "You are a helpful assistant that converts user questions about a single table named `data` "
        "into a single SQL SELECT query compatible with DuckDB/Pandas. The user will ask a single question. "
        "Return only the SQL between <SQL> and </SQL> tags and nothing else. Use LIMIT where appropriate. "
        "Assume the table name is `data`. Columns and types:\n" + cols_text
    )
    user_prompt = f"Question: {question}\n\nGive a single valid SQL SELECT statement."

    resp = openai.ChatCompletion.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0,
        max_tokens=512,
    )
    txt = resp["choices"][0]["message"]["content"].strip()
    # extract between tags if present
    import re
    m = re.search(r"<SQL>(.*?)</SQL>", txt, flags=re.S | re.I)
    if m:
        return m.group(1).strip()
    # otherwise, try to find a SELECT statement
    m2 = re.search(r"(SELECT[\s\S]*)", txt, flags=re.I)
    if m2:
        return m2.group(1).strip()
    return txt

@app.post("/query")
def query(q: QueryIn):
    meta = load_metadata()
    if q.file_id not in meta:
        raise HTTPException(status_code=404, detail="file_id not found")

    path = os.path.join(STORAGE_DIR, meta[q.file_id]["path"])
    try:
        if path.endswith(".parquet"):
            df = pd.read_parquet(path)
        else:
            df = pd.read_csv(path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load file: {e}")

    # build columns/types map
    cols = {c: str(df[c].dtype) for c in df.columns}

    # translate to SQL using OpenAI (if available)
    sql_text = None
    try:
        sql_text = generate_sql_with_openai(q.query, cols)
    except Exception as e:
        # fallback naive translator
        sql_text = f"SELECT * FROM data LIMIT 50"

    # run SQL with duckdb (register df as data)
    try:
        con = duckdb.connect(database=':memory:')
        con.register("data", df)
        # ensure SQL doesn't contain dangerous statements (basic guard)
        forbidden = ["INSERT", "UPDATE", "DELETE", "CREATE", "ALTER", "DROP", ";"]
        if any(f in sql_text.upper() for f in forbidden):
            # sanitize by running a simple select fallback
            result_df = df.head(50)
            used_sql = "SELECT * FROM data LIMIT 50"
        else:
            used_sql = sql_text
            result_df = con.execute(used_sql).df()
    except Exception as e:
        # fail-safe: return the first 50 rows
        result_df = df.head(50)
        used_sql = "SELECT * FROM data LIMIT 50"

    # prepare table data (list of rows)
    table = result_df.fillna("").to_dict(orient="records")

    # make a small chart if there is at least one numeric column
    chart_b64 = None
    numeric_cols = result_df.select_dtypes(include=["number"]).columns.tolist()
    if numeric_cols and len(result_df) > 0:
        try:
            col = numeric_cols[0]
            plot_df = result_df[[col]].head(20).reset_index()
            plt.figure(figsize=(6, 3))
            plt.bar(plot_df.index.astype(str), plot_df[col])
            plt.xticks(rotation=45, ha="right")
            plt.tight_layout()
            buf = io.BytesIO()
            plt.savefig(buf, format="png", bbox_inches="tight")
            plt.close()
            buf.seek(0)
            chart_b64 = "data:image/png;base64," + base64.b64encode(buf.read()).decode("utf-8")
        except Exception:
            chart_b64 = None

    # short textual summary using OpenAI (optional)
    text_answer = "Result returned."
    try:
        if OPENAI_API_KEY:
            summary_prompt = (
                f"User question: {q.query}\n"
                f"SQL used: {used_sql}\n"
                f"Here are the top 10 rows (as JSON) from the result: {result_df.head(10).to_json(orient='records')}\n\n"
                "Provide a short, plain-language answer/insight (3-5 lines) describing the result."
            )
            resp = openai.ChatCompletion.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "You summarize SQL query results in plain language."},
                    {"role": "user", "content": summary_prompt},
                ],
                temperature=0.3,
                max_tokens=200,
            )
            text_answer = resp["choices"][0]["message"]["content"].strip()
    except Exception:
        pass

    return {"answer": text_answer, "sql": used_sql, "table": table, "chart": chart_b64}

