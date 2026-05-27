import { databases, ID } from "@/lib/appwrite";
import { Query, Permission, Role } from "appwrite";
import { clearCache } from "@/lib/queryCache";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const FLAIRS_COL = import.meta.env.VITE_APPWRITE_COLLECTION_FORUM_FLAIRS || "forum_flairs";

export const invalidateFlairs = () => {
  clearCache("forum::flairs");
};

/**
 * Fetch all dynamic post flairs from Appwrite
 * @returns {Promise<Array>}
 */
export async function fetchFlairs() {
  const res = await databases.listDocuments(DATABASE_ID, FLAIRS_COL, [
    Query.limit(100),
  ]);
  return res.documents;
}

/**
 * Create a new Reddit-like post flair (Admin only role check is enforced by Appwrite permissions)
 * @param {object} param0
 * @param {string} param0.name
 * @param {string} param0.color
 * @param {string} param0.adminId
 * @returns {Promise<object>}
 */
export async function createFlair({ name, color, adminId }) {
  if (!name?.trim() || !color?.trim()) {
    throw new Error("Flair name and color hex are required.");
  }
  const cleanColor = color.trim().startsWith("#") ? color.trim() : `#${color.trim()}`;
  
  const doc = await databases.createDocument(
    DATABASE_ID,
    FLAIRS_COL,
    ID.unique(),
    {
      name: name.trim().slice(0, 50),
      color: cleanColor,
      createdBy: adminId,
    },
    [
      Permission.read(Role.any()),
      // Write operations are reserved for admin roles (enforced by Appwrite security layers)
    ]
  );
  
  invalidateFlairs();
  return doc;
}

/**
 * Delete a post flair (Admin only)
 * @param {string} flairId
 * @returns {Promise<string>}
 */
export async function deleteFlair(flairId) {
  if (!flairId) throw new Error("Flair ID is required.");
  
  await databases.deleteDocument(DATABASE_ID, FLAIRS_COL, flairId);
  invalidateFlairs();
  return flairId;
}
