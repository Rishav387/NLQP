 # 🧠 NLQP - Natural Language Query Processor

Convert natural language queries into SQL using a compiler-based approach.

---

## 📌 Project Overview

NLQP (Natural Language Query Processor) is a web-based system that allows users to interact with databases using simple English queries instead of writing SQL manually. The system processes user input, converts it into SQL queries using a compiler, executes them on a SQLite database, and displays results through an interactive interface.

---
 
 # Natural-Language-Query-Processor


src/
  components/
    Sidebar.jsx        # New: Sidebar for navigation
    Header.jsx         # From previous response
    Footer.jsx         # From previous response
    ResultDisplay.jsx  # From previous response
  pages/
    DatabaseList.jsx   # New: Panel for listing databases
    QueryConverter.jsx # New: Moved query logic from App.jsx
  App.jsx              # Updated: Main layout with routing
  index.css            # From previous response
  main.jsx             # Unchanged


 ---

## 🎯 Features

- 🔤 Convert natural language → SQL queries
- 🗄️ Create and manage database tables
- 📊 View and edit table data
- 🧾 Query history tracking
- ⚡ Fast execution using SQLite
- 💻 User-friendly web interface

---

## 🏗️ System Architecture


Frontend (React + Vite)

        ↓

Backend (Node.js + Express)

        ↓

Compiler (nlqp.exe via Wine)

        ↓

SQLite Database (nlqp.db)

        ↓

Results displayed in UI


---

## 🛠️ Tech Stack

- **Frontend:** React (Vite)
- **Backend:** Node.js, Express
- **Database:** SQLite
- **Compiler:** Lex & Yacc (nlqp.exe)
- **Other Tools:** Wine (for running .exe on Linux)

---

## ⚙️ Installation & Setup

### 1️⃣ Clone Repository

```bash
git clone https://github.com/Rishav387/NLQP.git
cd NLQP
2️⃣ Setup Backend
cd server
npm install
node index.js

Server runs at:

http://localhost:5000
3️⃣ Setup Frontend
cd mfrontend
npm install
npm run dev

Frontend runs at:

http://localhost:5173
4️⃣ Run Compiler (Important for Linux)

Install Wine:

sudo apt install wine64 wine32:i386
🧪 Example Queries
Natural Language	SQL Output
show all from employees	SELECT * FROM employees;
show employees where age > 30	SELECT * FROM employees WHERE age > 30;
show all from students	SELECT * FROM students;
📂 Project Structure
NLQP/
│
├── server/            # Backend (Express + SQLite)
│   ├── index.js       # Main server logic
│   └── nlqp.db        # Database file
│
├── mfrontend/         # Frontend (React + Vite)
│
├── compiler/          # NLP Compiler
│   └── nlqp.exe
│
└── README.md
🎤 How It Works
User enters a natural language query
Frontend sends request to backend
Backend runs NLQP compiler
Compiler converts input → SQL
SQL is executed on SQLite database
Results are returned and displayed
⚠️ Known Issues
Requires Wine to run .exe on Linux
Limited support for complex SQL queries
UI improvements in progress
🚀 Future Improvements
Native Linux compiler (remove Wine dependency)
Support for advanced SQL queries (JOIN, GROUP BY)
Improved UI/UX
Authentication system
👨‍💻 Author

Rishav Kumar
GitHub: https://github.com/Rishav387

⭐ Support

If you like this project, give it a ⭐ on GitHub!


---
