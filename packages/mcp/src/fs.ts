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

import { DataFormat, SerializedKey } from "@notesnook/crypto";
import {
  FileEncryptionMetadataWithOutputType,
  IFileStorage,
  RequestOptions
} from "@notesnook/core";

/**
 * Stub file storage implementation for the MCP server.
 * Attachment operations are not supported in the MCP context.
 */
export const FileStorage: IFileStorage = {
  async writeEncryptedBase64(
    _data: string,
    _key: SerializedKey,
    _mimeType: string
  ) {
    throw new Error("File operations are not supported in MCP server");
  },

  async readEncrypted<TOutputFormat extends DataFormat>(
    _filename: string,
    _key: SerializedKey,
    _cipherData: FileEncryptionMetadataWithOutputType<TOutputFormat>
  ) {
    return undefined;
  },

  uploadFile(_filename: string, _requestOptions: RequestOptions) {
    return {
      execute: async () => false as boolean,
      cancel: async () => {}
    };
  },

  downloadFile(_filename: string, _requestOptions: RequestOptions) {
    return {
      execute: async () => false as boolean,
      cancel: async () => {}
    };
  },

  async deleteFile(_filename: string, _requestOptions?: RequestOptions) {
    return false;
  },

  async exists(_filename: string) {
    return false;
  },

  async bulkExists(_filenames: string[]) {
    return [];
  },

  async getUploadedFileSize(_filename: string) {
    return 0;
  },

  async clearFileStorage() {},

  async hashBase64(_data: string) {
    return { hash: "", type: "xxh64" };
  }
};
