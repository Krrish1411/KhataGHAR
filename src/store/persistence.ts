import { db } from '../db';
import { encryptData } from '../services/crypto';
import type { EncryptedRecord, RecordType } from '../types';

export interface PendingRecordWrite {
  type: RecordType;
  item: { id: string; vaultId: string; updatedAt?: string };
}

let writeQueue: Promise<void> = Promise.resolve();

/**
 * Serializes encrypted record writes and executes them inside a single
 * atomic database transaction so memory and storage never drift apart.
 */
export function enqueueAtomicPersist(
  sessionKey: CryptoKey,
  writes: PendingRecordWrite[],
  deletes: string[] = []
): Promise<void> {
  if (writes.length === 0 && deletes.length === 0) {
    return Promise.resolve();
  }

  const job = writeQueue.then(async () => {
    const encrypted: EncryptedRecord[] = await Promise.all(
      writes.map(async ({ type, item }) => {
        const enc = await encryptData(item, sessionKey);
        return {
          id: item.id,
          vaultId: item.vaultId,
          type,
          iv: enc.iv,
          ciphertext: enc.ciphertext,
          updatedAt: item.updatedAt || new Date().toISOString(),
        };
      })
    );

    await db.transaction('rw', async () => {
      if (encrypted.length > 0) {
        await db.records.bulkPut(encrypted);
      }
      if (deletes.length > 0) {
        await db.records.bulkDelete(deletes);
      }
    });
  });

  writeQueue = job.catch(() => {
    // Keep queue alive after a failed write so subsequent mutations are not blocked
  });

  return job;
}
