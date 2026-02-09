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

import { Database } from "@notesnook/core";
import { SqliteDialect } from "@streetwriters/kysely";
import BetterSQLite3 from "better-sqlite3-multiple-ciphers";
import * as betterTrigram from "sqlite-better-trigram";
import * as fts5Html from "sqlite3-fts5-html";
import { getLoadablePath } from "sqlite-regex";
import path from "path";
import os from "os";
import { existsSync } from "fs";

import { NodeStorageInterface } from "./storage";
import { FileStorage } from "./fs";
import { Compressor } from "./compressor";

export interface DatabaseConfig {
  /** Path to the Notesnook SQLite database file */
  dbPath?: string;
  /** Password used to encrypt the SQLite database (hex-encoded key from Notesnook desktop) */
  dbPassword?: string;
}

function getDefaultDbPath(): string {
  const platform = os.platform();
  let configDir: string;
  if (platform === "win32") {
    configDir = path.join(
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
      "Notesnook"
    );
  } else if (platform === "darwin") {
    configDir = path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "Notesnook"
    );
  } else {
    configDir = path.join(
      process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"),
      "Notesnook"
    );
  }
  return path.join(configDir, "notesnook.sql");
}

export async function initDatabase(config: DatabaseConfig): Promise<Database> {
  const dbPath = config.dbPath || getDefaultDbPath();

  if (!existsSync(dbPath)) {
    throw new Error(
      `Notesnook database not found at: ${dbPath}\n` +
        `Make sure Notesnook desktop app has been run at least once, ` +
        `or set NOTESNOOK_DB_PATH to the correct database location.`
    );
  }

  const betterSqliteDb = BetterSQLite3(dbPath).unsafeMode(true);

  // Load required SQLite extensions for full-text search
  betterTrigram.load(betterSqliteDb);
  fts5Html.load(betterSqliteDb);
  betterSqliteDb.loadExtension(getLoadablePath());

  const db = new Database();
  db.setup({
    storage: new NodeStorageInterface(),
    fs: FileStorage,
    compressor: async () => Compressor,
    maxNoteVersions: async () => 1000,
    sqliteOptions: {
      dialect: (_name: string) =>
        new SqliteDialect({
          database: betterSqliteDb
        }),
      password: config.dbPassword,
      journalMode: "WAL",
      synchronous: "normal",
      tempStore: "memory",
      cacheSize: -32000,
      pageSize: 8192
    },
    batchSize: 500
  });

  await db.init();
  return db;
}
