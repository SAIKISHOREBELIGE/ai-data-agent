## 🏆 Author
SAIKISHORE BELIGE
📧 beligesaikishore1302@gmail.com
🔗 [LinkedIn](https://www.linkedin.com/in/saikishore02) | [GitHub](https://github.com/SAIKISHOREBELIGE)

---


# 🤖 AI Data Agent (Frontend)

This is the **React + TypeScript + Tailwind CSS frontend** for the **AI Data Agent** platform.  
It allows users to **upload Excel files**, **preview their data**, and **ask natural language questions** to get answers with **charts**, **tables**, and **insights**.

## 🌐 Live Demo
- **Frontend (Netlify):** [https://ai-data-agen-saikishore.netlify.app](https://ai-data-agen-saikishore.netlify.app)
- **Backend (Render):** [https://ai-data-agent-6eel.onrender.com](https://ai-data-agent-6eel.onrender.com)
---

## 🚀 Features

- 📂 **Excel File Upload** – Upload any `.xlsx` file (including messy or unnamed columns) and parse it instantly.  
- 🧠 **Conversational AI Interface** – Ask business questions in natural language and get meaningful, context-aware answers.  
- 📊 **Interactive Visualizations** – Get responses with line charts, data tables, and insight lists.  
- 🧼 **Robust Data Handling** – Handles dirty data, missing headers, vague questions, and multiple files smoothly.  
- 🧩 **Modular Frontend Architecture** – Built using modern React with clean components and centralized TypeScript types.

---

## 🛠️ Tech Stack

- ⚡ [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- 🧠 TypeScript
- 🎨 [Tailwind CSS](https://tailwindcss.com/)
- 📈 [Recharts](https://recharts.org/)
- 🧠 [Lucide Icons](https://lucide.dev/)

---
## 📁 Project Structure

```plaintext
frontend/
├── src/
│   ├── components/     # UI components
│   ├── types.ts        # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── tailwind.config.js
├── postcss.config.js
├── vite.config.ts
├── package.json
└── README.md



---

## 🧪 Run the Frontend Locally
1️⃣ Install dependencies
```bash
npm install

2️⃣ Start the development server

npm run dev

The app will run at:
👉 http://localhost:5173

---
### 🧠 How to Use

Go to the Upload tab and upload any Excel file.

Switch to the Data Preview tab to view parsed data.

Open the Chat tab and ask questions like:

“Give me a summary”

“Show trends over time”

“What are the top categories?”

View answers with tables, charts, and insights 🎯

---

🧪 Edge Cases to Test

✅ Upload files with missing headers or messy data.

✅ Upload multiple files and switch between them in the sidebar.

✅ Ask vague questions like “What’s interesting?” — the system should respond gracefully.

✅ Ask questions before uploading — should show a friendly prompt.

---

🧰 Development Notes

Tailwind CSS is fully configured via postcss.config.js and tailwind.config.js.

All types/interfaces are centralized in src/types.ts for consistency.

Component structure is modular and easy to extend.

vite.config.ts uses default React settings (no extra Tailwind plugins needed).


