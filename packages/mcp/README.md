# @notesnook/mcp

Model Context Protocol (MCP) server for [Notesnook](https://notesnook.com/) — access your notes from Claude and other AI assistants.

## Prerequisites

- **Notesnook desktop app** must have been run at least once (to create the local database)
- **Node.js** 18 or later

## Installation

```bash
npm install -g @notesnook/mcp
```

Or run directly with npx:

```bash
npx @notesnook/mcp
```

## Configuration

The server is configured via environment variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `NOTESNOOK_DB_PATH` | No | Path to the Notesnook SQLite database. Defaults to the standard Notesnook desktop app location. |
| `NOTESNOOK_DB_PASSWORD` | No | Password for the encrypted SQLite database (hex-encoded). Only needed if the desktop app uses database encryption. |

### Default database locations

- **Windows:** `%APPDATA%\Notesnook\notesnook.sql`
- **macOS:** `~/Library/Application Support/Notesnook/notesnook.sql`
- **Linux:** `~/.config/Notesnook/notesnook.sql`

## Usage with Claude Desktop

Add to your Claude Desktop MCP configuration (`~/.claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "notesnook": {
      "command": "npx",
      "args": ["@notesnook/mcp"],
      "env": {
        "NOTESNOOK_DB_PATH": "/path/to/notesnook.sql"
      }
    }
  }
}
```

## Usage with Claude Code

Add to your Claude Code MCP settings:

```bash
claude mcp add notesnook npx @notesnook/mcp
```

Or with a custom database path:

```bash
claude mcp add notesnook -e NOTESNOOK_DB_PATH=/path/to/notesnook.sql npx @notesnook/mcp
```

## Available Tools

### Notes

| Tool | Description |
|------|-------------|
| `list_notes` | List notes with pagination and sorting options |
| `read_note` | Read a note's full content (as markdown, HTML, or plain text) |
| `search_notes` | Full-text search across note titles and content |
| `create_note` | Create a new note with HTML content |
| `update_note` | Update an existing note's title and/or content |
| `delete_note` | Move a note to the trash |

### Notebooks

| Tool | Description |
|------|-------------|
| `list_notebooks` | List all notebooks with note counts |
| `read_notebook` | List all notes in a specific notebook |

### Tags

| Tool | Description |
|------|-------------|
| `list_tags` | List all tags |
| `get_notes_by_tag` | Get all notes with a specific tag |

### Organization

| Tool | Description |
|------|-------------|
| `add_note_to_notebook` | Add a note to a notebook |
| `tag_note` | Add a tag to a note (creates the tag if needed) |

## Search Query Syntax

The `search_notes` tool supports special query syntax:

- `#tag:tagname` — filter by tag
- `@notebook:name` — filter by notebook
- `@color:name` — filter by color
- Plain text — full-text search across titles and content

## Important Notes

- **End-to-end encryption:** Notesnook encrypts note content with your master key. This MCP server reads from the local database where content is stored after decryption by the desktop app. It does not need your Notesnook account password.
- **Close the desktop app** before starting the MCP server if you encounter database locking issues, or ensure WAL mode is enabled (default).
- **Read-only safety:** While the server supports creating and editing notes, it never permanently deletes data — the `delete_note` tool only moves notes to trash.

## License

GPL-3.0-or-later
