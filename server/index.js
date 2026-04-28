import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(bodyParser.json());

// Initialize SQLite database
const db = new Database(path.join(__dirname, 'nlqp.db'), { verbose: console.log });
console.log('Connected to SQLite Database');

// Endpoint to parse natural language to SQL and execute
app.post('/parse', (req, res) => {
  const nlqpPath = path.join(__dirname, '../compiler/nlqp.exe');
  console.log('Running executable at:', nlqpPath);
//++++++++++++++++++++++++++++ changed part
  const nlqpProcess = spawn('wine',[nlqpPath]);

nlqpProcess.on('error', (err) => {
  console.error('Failed to start subprocess:', err);
  if (!res.headersSent) {
    res.status(500).send('Failed to run NLQP compiler');
  }
});
//++++++++++++++++++++++++++++++++++++++++
  let output = '';
  nlqpProcess.stdout.on('data', (data) => {
    output += data.toString();
    console.log('Raw output from nlqp.exe:', output);
  });

  nlqpProcess.stderr.on('data', (data) => {
    console.error('Error from nlqp:', data.toString());
  });

  nlqpProcess.on('close', (code) => {
    console.log(`nlqp process exited with code ${code}`);
    if (code !== 0 || !output.trim()) {
      return res.status(400).send('Failed to generate SQL');
    }

    /*const queryText = req.body.query;*/
    //++++++++++++++++
   /*let generatedSql = output.trim()
  .replace(/^SQL Output: /i, '');*/

let queryText = req.body.query.toLowerCase();

// Base SQL from compiler
let generatedSql = output.trim().replace(/^SQL Output: /i, '');

// 🔥 CUSTOM WHERE HANDLING (SAFE VERSION)
if (queryText.includes("where")) {
  try {
    console.log("Applying custom WHERE logic...");

    // Extract table name
    let tableMatch = queryText.match(/from (\w+)/) || queryText.match(/show (\w+)/);
    let tableName = tableMatch ? tableMatch[1] : "employees";

    // Extract condition
    let conditionMatch = queryText.match(/where (.+)/);
    let condition = conditionMatch ? conditionMatch[1] : "";

    // Convert natural language to SQL operators
    condition = condition
      .replace(/greater than/g, '>')
      .replace(/less than/g, '<')
      .replace(/equals/g, '=');

    // Handle string values (like name = Alice)
    condition = condition.replace(/(\w+)\s*=\s*(\w+)/g, (match, col, val) => {
      if (isNaN(val)) return `${col} = '${val}'`;
      return match;
    });

    generatedSql = `SELECT * FROM ${tableName} WHERE ${condition}`;
  } catch (err) {
    console.error("Custom WHERE parsing error:", err);
  }
}

console.log("Final SQL:", generatedSql);

    try {
      const result = db.prepare(generatedSql).all();

      db.prepare(
        'INSERT INTO query_history (query_text, generated_sql, result) VALUES (?, ?, ?)'
      ).run(queryText, generatedSql, JSON.stringify(result));

      res.send({ sql: generatedSql, results: result });
    } catch (err) {
      console.error('Database error:', err);
      res.status(400).send(`Error executing query: ${err.message}`);
    }
  });

  nlqpProcess.stdin.write(req.body.query);
  nlqpProcess.stdin.end();
});

// Endpoint to fetch query history
app.get('/history', (req, res) => {
  try {
    const results = db.prepare('SELECT * FROM query_history ORDER BY generated_at DESC').all();
    res.send(results);
  } catch (err) {
    console.error('Error fetching history:', err);
    res.status(400).send(`Error fetching history: ${err.message}`);
  }
});

// Endpoint to create a database table
app.post('/create-database', (req, res) => {
  const { tableName, columns } = req.body;
  if (!tableName || !columns || !Array.isArray(columns) || columns.length === 0) {
    return res.status(400).send('Table name and at least one column are required');
  }

  try {
    const columnDefs = columns.map(col => `${col.name} ${col.type}`).join(', ');
    const sql = `CREATE TABLE IF NOT EXISTS ${tableName} (${columnDefs})`;
    db.exec(sql);
    res.send({ message: `Table ${tableName} created successfully` });
  } catch (err) {
    console.error('Error creating table:', err);
    res.status(400).send(`Error creating table: ${err.message}`);
  }
});

// Endpoint to list all databases (tables)
app.get('/databases', (req, res) => {
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'query_history'").all();
    const databases = tables.map(table => {
      let lastEdit = 'N/A';
      try {
        db.prepare(`SELECT 1 FROM pragma_table_info('${table.name}') WHERE name='generated_at'`).get();
        const editTime = db.prepare(`SELECT MAX(generated_at) as lastEdit FROM ${table.name}`).pluck().get();
        lastEdit = editTime || 'N/A';
      } catch (e) {
        // Ignore if generated_at doesn't exist
      }
      return { id: table.name, name: table.name, lastEdit };
    });
    res.send(databases);
  } catch (err) {
    console.error('Error fetching databases:', err);
    res.status(400).send(`Error fetching databases: ${err.message}`);
  }
});

// Endpoint to view table data
app.get('/view-table/:tableName', (req, res) => {
  const { tableName } = req.params;
  try {
    const result = db.prepare(`SELECT * FROM ${tableName}`).all();
    res.send({ tableName, data: result });
  } catch (err) {
    console.error('Error fetching table data:', err);
    res.status(400).send(`Error fetching table data: ${err.message}`);
  }
});

// Endpoint to edit table structure and data
app.post('/edit-table/:tableName', (req, res) => {
  const { tableName } = req.params;
  const { action, columnName, columnType, rowData, rowId, columnsToKeep } = req.body;

  try {
    if (action === 'addColumn') {
      const sql = `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`;
      db.exec(sql);
      res.send({ message: `Added column ${columnName} to ${tableName}` });
    } else if (action === 'addRow') {
      const columnsInfo = db.prepare(`PRAGMA table_info(${tableName})`).all();
      const existingColumns = columnsInfo.map(col => col.name);

      if (existingColumns.length === 0 && rowData && Object.keys(rowData).length > 0) {
        // Handle empty table with column definitions from rowData
        const columns = Object.keys(rowData).map(col => `${col} TEXT`).join(', '); // Default to TEXT type for simplicity
        db.exec(`CREATE TABLE IF NOT EXISTS ${tableName} (${columns})`);
        const validColumns = Object.keys(rowData);
        const placeholders = validColumns.map(() => '?').join(', ');
        const values = validColumns.map(col => rowData[col]);
        const sql = `INSERT INTO ${tableName} (${validColumns.join(', ')}) VALUES (${placeholders})`;
        db.prepare(sql).run(...values);
      } else {
        // Handle non-empty table
        const validColumns = Object.keys(rowData).filter(col => existingColumns.includes(col));
        if (validColumns.length === 0) return res.status(400).send('No valid columns provided');
        const columns = validColumns.join(', ');
        const placeholders = validColumns.map(() => '?').join(', ');
        const values = validColumns.map(col => rowData[col]);
        const sql = `INSERT INTO ${tableName} (${columns}) VALUES (${placeholders})`;
        db.prepare(sql).run(...values);
      }
      res.send({ message: `Added row to ${tableName}` });
    } else if (action === 'deleteRow') {
      const columnsInfo = db.prepare(`PRAGMA table_info(${tableName})`).all();
      if (!columnsInfo.some(col => col.name === 'id' && col.pk)) {
        return res.status(400).send('Table must have an id column as primary key for deletion');
      }
      const existingRow = db.prepare(`SELECT id FROM ${tableName} WHERE id = ?`).get(rowId);
      if (!existingRow) {
        return res.status(400).send(`No row with id ${rowId} found`);
      }
      const sql = `DELETE FROM ${tableName} WHERE id = ?`;
      db.prepare(sql).run(rowId);
      res.send({ message: `Deleted row with id ${rowId} from ${tableName}` });
    } else if (action === 'deleteColumn') {
      const columnsInfo = db.prepare(`PRAGMA table_info(${tableName})`).all();
      const existingColumns = columnsInfo.map(col => col.name);
      if (!columnsToKeep || columnsToKeep.length === 0) {
        return res.status(400).send('At least one column must be selected to keep');
      }
      const invalidColumns = columnsToKeep.filter(col => !existingColumns.includes(col));
      if (invalidColumns.length > 0) {
        return res.status(400).send(`Invalid columns selected: ${invalidColumns.join(', ')}`);
      }

      const originalData = db.prepare(`SELECT * FROM ${tableName}`).all();
      const newColumns = columnsToKeep.map(col => `${col} ${columnsInfo.find(c => c.name === col).type}`).join(', ');
      db.exec(`CREATE TABLE ${tableName}_temp (${newColumns})`);

      const columnsStr = columnsToKeep.join(', ');
      const insertSql = `INSERT INTO ${tableName}_temp (${columnsStr}) SELECT ${columnsStr} FROM ${tableName}`;
      db.exec(insertSql);

      db.exec(`DROP TABLE ${tableName}`);
      db.exec(`ALTER TABLE ${tableName}_temp RENAME TO ${tableName}`);

      res.send({ message: `Deleted columns ${existingColumns.filter(col => !columnsToKeep.includes(col)).join(', ')} from ${tableName}` });
    } else {
      res.status(400).send('Unsupported action');
    }
  } catch (err) {
    console.error('Error editing table:', err);
    res.status(400).send(`Error editing table: ${err.message}`);
  }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
