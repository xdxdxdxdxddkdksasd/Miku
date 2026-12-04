import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { db } from '../firebase';

const MAX_BATCH_OPS = 450;

/**
 * Deletes a ticket and all documents inside its `messages` subcollection.
 * For applicants, queries with `ticketApplicantUid == currentUid` to satisfy Firestore list rules.
 * Deletes message docs first/alongside the parent ticket in the final batch so parent-lookup
 * checks on `tickets/{ticketId}` succeed during subcollection deletion.
 */
export async function deleteTicketWithMessages(
  ticketId: string,
  viewerRole: 'applicant' | 'officer',
  currentUid: string
): Promise<void> {
  const messagesCol = collection(db, 'tickets', ticketId, 'messages');
  const messagesQuery =
    viewerRole === 'applicant'
      ? query(messagesCol, where('ticketApplicantUid', '==', currentUid))
      : messagesCol;

  const snap = await getDocs(messagesQuery);
  const messageRefs: DocumentReference[] = snap.docs.map((d) => d.ref);
  const ticketRef = doc(db, 'tickets', ticketId);

  if (messageRefs.length === 0) {
    const batch = writeBatch(db);
    batch.delete(ticketRef);
    await batch.commit();
    return;
  }

  for (let i = 0; i < messageRefs.length; i += MAX_BATCH_OPS) {
    const chunk = messageRefs.slice(i, i + MAX_BATCH_OPS);
    const isLastChunk = i + MAX_BATCH_OPS >= messageRefs.length;
    const batch = writeBatch(db);

    for (const ref of chunk) {
      batch.delete(ref);
    }

    if (isLastChunk) {
      batch.delete(ticketRef);
    }

    await batch.commit();
  }
}
