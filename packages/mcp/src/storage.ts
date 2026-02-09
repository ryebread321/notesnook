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

import {
  Cipher,
  NNCrypto,
  SerializedKey,
  SerializedKeyPair,
  AsymmetricCipher
} from "@notesnook/crypto";
import { IStorage } from "@notesnook/core";

export class NodeStorageInterface implements IStorage {
  private storage: Record<string, unknown> = {};
  private crypto = new NNCrypto();

  async write<T>(key: string, data: T): Promise<void> {
    this.storage[key] = data;
  }

  async writeMulti<T>(entries: [string, T][]): Promise<void> {
    for (const [key, value] of entries) {
      this.storage[key] = value;
    }
  }

  async readMulti<T>(keys: string[]): Promise<[string, T][]> {
    const result: [string, T][] = [];
    for (const key of keys) {
      result.push([key, this.storage[key] as T]);
    }
    return result;
  }

  async read<T>(key: string, _isArray?: boolean): Promise<T | undefined> {
    return this.storage[key] as T | undefined;
  }

  async remove(key: string): Promise<void> {
    delete this.storage[key];
  }

  async removeMulti(keys: string[]): Promise<void> {
    for (const key of keys) {
      delete this.storage[key];
    }
  }

  async clear(): Promise<void> {
    this.storage = {};
  }

  async getAllKeys(): Promise<string[]> {
    return Object.keys(this.storage);
  }

  async encrypt(
    key: SerializedKey,
    plainText: string
  ): Promise<Cipher<"base64">> {
    return await this.crypto.encrypt(key, plainText, "text", "base64");
  }

  async encryptMulti(
    key: SerializedKey,
    items: string[]
  ): Promise<Cipher<"base64">[]> {
    return await this.crypto.encryptMulti(key, items, "text", "base64");
  }

  async decrypt(
    key: SerializedKey,
    cipherData: Cipher<"base64">
  ): Promise<string> {
    cipherData.format = "base64";
    return this.crypto.decrypt(key, cipherData, "text");
  }

  async decryptMulti(
    key: SerializedKey,
    items: Cipher<"base64">[]
  ): Promise<string[]> {
    for (const c of items) c.format = "base64";
    return this.crypto.decryptMulti(key, items, "text");
  }

  async decryptAsymmetric(
    _keyPair: SerializedKeyPair,
    _cipherData: AsymmetricCipher<"base64">
  ): Promise<string> {
    throw new Error("Asymmetric decryption not supported in MCP server");
  }

  async deriveCryptoKey(credentials: SerializedKey): Promise<void> {
    const { password, salt } = credentials;
    if (!password || !salt) return;
    const keyData = await this.crypto.exportKey(password, salt);
    await this.write("userEncryptionKey", keyData.key);
  }

  async hash(password: string, email: string): Promise<string> {
    const APP_SALT = "oVzKtazBo7d8sb7TBvY9jw";
    return await this.crypto.hash(password, `${APP_SALT}${email}`);
  }

  async getCryptoKey(): Promise<string | undefined> {
    return await this.read<string>("userEncryptionKey");
  }

  async generateCryptoKey(
    password: string,
    salt?: string
  ): Promise<SerializedKey> {
    return { password, salt };
  }

  async generateCryptoKeyPair(): Promise<SerializedKeyPair> {
    throw new Error("Key pair generation not supported in MCP server");
  }

  async generateCryptoKeyFallback(
    password: string,
    salt?: string
  ): Promise<SerializedKey> {
    return { password, salt };
  }

  async deriveCryptoKeyFallback(credentials: SerializedKey): Promise<void> {
    return this.deriveCryptoKey(credentials);
  }
}
