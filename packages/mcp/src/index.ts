#!/usr/bin/env node
/*
This file is part of the Notesnook project (https://notesnook.com/)

Copyright (C) 2023 Streetwriters (Private) Limited

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { initDatabase, DatabaseConfig } from "./database";
import { registerTools } from "./tools";

async function main() {
  const config: DatabaseConfig = {
    dbPath: process.env.NOTESNOOK_DB_PATH,
    dbPassword: process.env.NOTESNOOK_DB_PASSWORD
  };

  // Initialize the Notesnook database
  let db;
  try {
    db = await initDatabase(config);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Failed to initialize Notesnook database: ${message}\n`);
    process.exit(1);
  }

  // Create MCP server
  const server = new McpServer({
    name: "notesnook",
    version: "1.0.0"
  });

  // Register all tools
  registerTools(server, db);

  // Connect via stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err}\n`);
  process.exit(1);
});
