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
import { z } from "zod";
import { Database } from "@notesnook/core";

function formatDate(timestamp: number): string {
  return new Date(timestamp).toISOString();
}

export function registerTools(server: McpServer, db: Database) {
  // ── Notes ──────────────────────────────────────────────────────────

  server.tool(
    "list_notes",
    "List notes in your Notesnook vault. Returns note IDs, titles, and dates. " +
      "Use 'limit' and 'offset' for pagination. " +
      "Use 'sort_by' and 'sort_direction' to control ordering.",
    {
      limit: z.number().int().min(1).max(200).default(50).describe("Max notes to return"),
      offset: z.number().int().min(0).default(0).describe("Number of notes to skip"),
      sort_by: z
        .enum(["dateEdited", "dateCreated", "dateModified", "title"])
        .default("dateEdited")
        .describe("Field to sort by"),
      sort_direction: z
        .enum(["desc", "asc"])
        .default("desc")
        .describe("Sort direction")
    },
    async ({ limit, offset, sort_by, sort_direction }) => {
      const allNotes = await db.notes.all.items(undefined, {
        sortBy: sort_by,
        sortDirection: sort_direction
      });

      const paginated = allNotes.slice(offset, offset + limit);

      const noteList = paginated.map((note) => ({
        id: note.id,
        title: note.title,
        headline: note.headline || "",
        pinned: note.pinned,
        favorite: note.favorite,
        readonly: note.readonly,
        dateCreated: formatDate(note.dateCreated),
        dateEdited: formatDate(note.dateEdited)
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                total: allNotes.length,
                offset,
                limit,
                notes: noteList
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "read_note",
    "Read the full content of a note by its ID. Returns the note content in the requested format (html, markdown, or plain text).",
    {
      id: z.string().describe("The note ID"),
      format: z
        .enum(["md", "html", "txt"])
        .default("md")
        .describe("Output format: md (markdown), html, or txt (plain text)")
    },
    async ({ id, format }) => {
      const note = await db.notes.note(id);
      if (!note) {
        return {
          content: [{ type: "text" as const, text: `Note not found: ${id}` }],
          isError: true
        };
      }

      const exported = await db.notes.export(id, {
        format: format as "md" | "html" | "txt",
        disableTemplate: true
      });

      if (exported === false) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to export note content. The note may be locked in a vault.`
            }
          ],
          isError: true
        };
      }

      const metadata = {
        id: note.id,
        title: note.title,
        pinned: note.pinned,
        favorite: note.favorite,
        readonly: note.readonly,
        dateCreated: formatDate(note.dateCreated),
        dateEdited: formatDate(note.dateEdited)
      };

      // Get tags for this note
      const tags = await db.notes.tags(id);
      const tagNames = tags.map((t) => t.title);

      return {
        content: [
          {
            type: "text" as const,
            text:
              `# ${note.title}\n\n` +
              `**Tags:** ${tagNames.length > 0 ? tagNames.join(", ") : "none"}\n` +
              `**Created:** ${metadata.dateCreated}\n` +
              `**Edited:** ${metadata.dateEdited}\n` +
              `**Pinned:** ${metadata.pinned} | **Favorite:** ${metadata.favorite}\n\n` +
              `---\n\n` +
              exported
          }
        ]
      };
    }
  );

  server.tool(
    "search_notes",
    "Search for notes by text query. Searches across note titles and content using full-text search. " +
      "Supports special query syntax: '#tag:name' to filter by tag, '@notebook:name' to filter by notebook.",
    {
      query: z.string().min(1).describe("Search query text"),
      limit: z.number().int().min(1).max(100).default(20).describe("Max results to return")
    },
    async ({ query, limit }) => {
      const results = await db.lookup.notes(query);
      const items = await results.items(limit);

      const noteList = items.map((note) => ({
        id: note.id,
        title: note.title,
        headline: note.headline || "",
        dateEdited: formatDate(note.dateEdited)
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                query,
                count: noteList.length,
                results: noteList
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "create_note",
    "Create a new note in Notesnook. Content should be provided as HTML (the native Notesnook format). " +
      "Simple HTML like '<p>text</p>' works fine. Returns the new note's ID.",
    {
      title: z.string().describe("Note title"),
      content: z
        .string()
        .describe("Note content as HTML (e.g., '<p>Hello world</p>')"),
      notebook_id: z
        .string()
        .optional()
        .describe("Optional notebook ID to add the note to"),
      tags: z
        .array(z.string())
        .optional()
        .describe("Optional list of tag names to add to the note"),
      pinned: z.boolean().default(false).describe("Pin the note"),
      favorite: z.boolean().default(false).describe("Mark as favorite")
    },
    async ({ title, content, notebook_id, tags, pinned, favorite }) => {
      const noteId = await db.notes.add({
        title,
        content: { type: "tiptap", data: content },
        pinned,
        favorite
      });

      if (!noteId) {
        return {
          content: [
            { type: "text" as const, text: "Failed to create note" }
          ],
          isError: true
        };
      }

      // Add to notebook if specified
      if (notebook_id) {
        await db.notes.addToNotebook(notebook_id, noteId);
      }

      // Add tags if specified
      if (tags && tags.length > 0) {
        for (const tagTitle of tags) {
          const tagId = await db.tags.add({ title: tagTitle });
          if (tagId) {
            await db.relations.add(
              { type: "tag", id: tagId },
              { type: "note", id: noteId }
            );
          }
        }
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ id: noteId, title, created: true }, null, 2)
          }
        ]
      };
    }
  );

  server.tool(
    "update_note",
    "Update an existing note's content and/or title.",
    {
      id: z.string().describe("The note ID to update"),
      title: z.string().optional().describe("New title (omit to keep current)"),
      content: z
        .string()
        .optional()
        .describe("New content as HTML (omit to keep current)")
    },
    async ({ id, title, content }) => {
      const existing = await db.notes.note(id);
      if (!existing) {
        return {
          content: [{ type: "text" as const, text: `Note not found: ${id}` }],
          isError: true
        };
      }

      const update: Record<string, unknown> = { id };
      if (title !== undefined) update.title = title;
      if (content !== undefined)
        update.content = { type: "tiptap", data: content };

      await db.notes.add(update as any);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              { id, updated: true, title: title || existing.title },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "delete_note",
    "Move a note to the trash. This does not permanently delete it.",
    {
      id: z.string().describe("The note ID to delete")
    },
    async ({ id }) => {
      const existing = await db.notes.note(id);
      if (!existing) {
        return {
          content: [{ type: "text" as const, text: `Note not found: ${id}` }],
          isError: true
        };
      }

      await db.notes.moveToTrash(id);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              { id, title: existing.title, trashed: true },
              null,
              2
            )
          }
        ]
      };
    }
  );

  // ── Notebooks ──────────────────────────────────────────────────────

  server.tool(
    "list_notebooks",
    "List all notebooks in your Notesnook vault.",
    {},
    async () => {
      const notebooks = await db.notebooks.all.items();
      const counts = await db.notebooks.totalNotes(
        ...notebooks.map((n) => n.id)
      );

      const notebookList = notebooks.map((nb, i) => ({
        id: nb.id,
        title: nb.title,
        description: nb.description || "",
        noteCount: counts[i] || 0,
        pinned: nb.pinned,
        dateCreated: formatDate(nb.dateCreated),
        dateEdited: formatDate(nb.dateEdited)
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              { count: notebookList.length, notebooks: notebookList },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "read_notebook",
    "List all notes in a specific notebook.",
    {
      id: z.string().describe("The notebook ID"),
      limit: z.number().int().min(1).max(200).default(50).describe("Max notes to return"),
      offset: z.number().int().min(0).default(0).describe("Number of notes to skip")
    },
    async ({ id, limit, offset }) => {
      const notebook = await db.notebooks.notebook(id);
      if (!notebook) {
        return {
          content: [
            { type: "text" as const, text: `Notebook not found: ${id}` }
          ],
          isError: true
        };
      }

      const noteIds = await db.notebooks.notes(id);
      const paginated = noteIds.slice(offset, offset + limit);

      const notes: Array<{
        id: string;
        title: string;
        headline: string;
        dateEdited: string;
      }> = [];

      for (const noteId of paginated) {
        const note = await db.notes.note(noteId);
        if (note) {
          notes.push({
            id: note.id,
            title: note.title,
            headline: note.headline || "",
            dateEdited: formatDate(note.dateEdited)
          });
        }
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                notebook: {
                  id: notebook.id,
                  title: notebook.title,
                  description: notebook.description || ""
                },
                total: noteIds.length,
                offset,
                limit,
                notes
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  // ── Tags ───────────────────────────────────────────────────────────

  server.tool(
    "list_tags",
    "List all tags in your Notesnook vault.",
    {},
    async () => {
      const tags = await db.tags.all.items();

      const tagList = tags.map((tag) => ({
        id: tag.id,
        title: tag.title,
        dateCreated: formatDate(tag.dateCreated)
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              { count: tagList.length, tags: tagList },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "get_notes_by_tag",
    "Get all notes that have a specific tag.",
    {
      tag: z.string().describe("Tag name to filter by")
    },
    async ({ tag }) => {
      // Use the search/lookup to filter by tag
      const results = await db.lookup.notes(`#tag:${tag}`);
      const items = await results.items();

      const noteList = items.map((note) => ({
        id: note.id,
        title: note.title,
        headline: note.headline || "",
        dateEdited: formatDate(note.dateEdited)
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              { tag, count: noteList.length, notes: noteList },
              null,
              2
            )
          }
        ]
      };
    }
  );

  // ── Note Organization ──────────────────────────────────────────────

  server.tool(
    "add_note_to_notebook",
    "Add a note to a notebook.",
    {
      note_id: z.string().describe("The note ID"),
      notebook_id: z.string().describe("The notebook ID")
    },
    async ({ note_id, notebook_id }) => {
      const note = await db.notes.note(note_id);
      if (!note) {
        return {
          content: [
            { type: "text" as const, text: `Note not found: ${note_id}` }
          ],
          isError: true
        };
      }

      const notebook = await db.notebooks.notebook(notebook_id);
      if (!notebook) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Notebook not found: ${notebook_id}`
            }
          ],
          isError: true
        };
      }

      await db.notes.addToNotebook(notebook_id, note_id);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                note: { id: note_id, title: note.title },
                notebook: { id: notebook_id, title: notebook.title },
                added: true
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.tool(
    "tag_note",
    "Add a tag to a note. Creates the tag if it doesn't exist.",
    {
      note_id: z.string().describe("The note ID"),
      tag: z.string().describe("Tag name to add")
    },
    async ({ note_id, tag }) => {
      const note = await db.notes.note(note_id);
      if (!note) {
        return {
          content: [
            { type: "text" as const, text: `Note not found: ${note_id}` }
          ],
          isError: true
        };
      }

      const tagId = await db.tags.add({ title: tag });
      if (tagId) {
        await db.relations.add(
          { type: "tag", id: tagId },
          { type: "note", id: note_id }
        );
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                note: { id: note_id, title: note.title },
                tag,
                tagged: true
              },
              null,
              2
            )
          }
        ]
      };
    }
  );
}
