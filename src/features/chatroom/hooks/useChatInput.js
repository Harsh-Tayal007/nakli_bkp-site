import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { databases, ID } from "@/lib/appwrite";
import { Query } from "appwrite";
import { createNotification, getUserIdByUsername } from "@/services/notification/notificationService";
import { DB, CHAT, SEEN } from "../constants";
import { stripHtml, tryAppwrite, sortMessages, getImagesFromMessage } from "../helpers";
import { getPublicIdFromUrl, deleteFromCloudinary } from "../utils/cloudinaryUtils";
import { saveRecentGif } from "../utils/giphyUtils";

// ─────────────────────────────────────────────────────────────────────────────
// compressImage
//
// KEY FIXES vs the previous version:
//  1. URL.revokeObjectURL is called INSIDE the toBlob callback (after the
//     canvas has finished exporting), NOT in img.onload. Revoking in onload
//     races with toBlob on every browser — the GC can reclaim the backing
//     store before the async encode is complete, producing a blank JPEG.
//  2. Each call creates its own Image / canvas so parallel Promise.all calls
//     never share state and cannot clobber each other.
//  3. img.src is assigned LAST (after onload/onerror are wired) to avoid a
//     theoretical missed-load race on cached blobs.
// ─────────────────────────────────────────────────────────────────────────────
async function compressImage(file, maxPx = 1800, quality = 0.88) {
  // Skip tiny files and formats where JPEG re-encode hurts quality / size
  if (
    file.size < 150_000 ||
    file.type === "image/gif" ||
    file.type === "image/webp"
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    let objectUrl = null;

    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch (err) {
        console.warn("[compressImage] img.decode() failed:", err);
      }

      // ✅ Do NOT revoke here — canvas.toBlob reads the image data
      //    asynchronously. Revoking before toBlob finishes gives a blank file.
      const { naturalWidth: w, naturalHeight: h } = img;
      const scale = Math.min(1, maxPx / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d");

      // Pre-fill canvas with solid white background to avoid alpha-channel transparency
      // rendering as black or entirely blank when outputting to image/jpeg in WebViews
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          // ✅ Revoke HERE — canvas is done reading; safe to free memory now
          if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
            objectUrl = null;
          }

          if (!blob || blob.size >= file.size) {
            // Compression made it bigger or failed — use original
            resolve(file);
          } else {
            resolve(
              new File([blob], file.name, {
                type: "image/jpeg",
                lastModified: Date.now(),
              })
            );
          }
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      resolve(file); // fall back to original on any load error
    };

    // Assign src last so onload/onerror are already wired
    objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
export function useChatInput({
  user,
  profile,
  scrollContainerRef,
  programmaticScrollRef,
  setTypingStatus,
  showSuccess,
  showError,
  triggerAuthModal,
  messages,
  setMessages,
  messagesRef,
  reactionsMap,
  seenMap,
  reactionsEnabled,
  seenEnabled,
  textareaRef,
  inputRef,
  imageInputRef,
  cameraInputRef,
  setShowGiphy,
}) {
  const [messageText, setMessageText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [editingImageSrc, setEditingImageSrc] = useState(null);

  const [pendingImageFiles, setPendingImageFiles] = useState([]);
  const [pendingImageUrls, setPendingImageUrls] = useState([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  const pendingImageUrlsRef = useRef([]);
  useEffect(() => {
    pendingImageUrlsRef.current = pendingImageUrls;
  }, [pendingImageUrls]);

  const DRAFT_KEY = "nakli_bkp_chat_draft";

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef?.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120
      )}px`;
    }
  }, [messageText, textareaRef]);

  // Restore draft on mount
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (savedDraft) setMessageText(savedDraft);
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Persist draft on every keystroke (only when not editing)
  useEffect(() => {
    if (!editingMessage) {
      try {
        if (messageText) {
          localStorage.setItem(DRAFT_KEY, messageText);
        } else {
          localStorage.removeItem(DRAFT_KEY);
        }
      } catch {
        /* storage unavailable */
      }
    }
  }, [messageText, editingMessage]);

  // Revoke blob URLs on unmount
  useEffect(() => {
    return () => {
      pendingImageUrlsRef.current.forEach((item) => {
        if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
      });
    };
  }, []);

  // Optimistic "sending" preview while uploading
  const displayMessages = useMemo(() => {
    if (uploadingImage && pendingImageUrls.length > 0) {
      const tempMsg = {
        $id: "sending-temp",
        user_id: user?.$id,
        username: profile?.username || user?.name || "You",
        avatar_url: profile?.avatar_url || "",
        // Use HTML-img format so getImagesFromMessage regex path handles it
        message: pendingImageUrls
          .map((item) => `<p><img src="${item.url}" alt="img" /></p>`)
          .join(""),
        created_at: new Date().toISOString(),
        sending: true,
      };
      return [...messages, tempMsg];
    }
    return messages;
  }, [messages, uploadingImage, pendingImageUrls, user, profile]);

  // ── Image selection ──────────────────────────────────────────────────────
  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const totalSelected = pendingImageFiles.length + files.length;
    if (totalSelected > 5) {
      if (showError) showError("You can send up to 5 photos at once");
      const allowedCount = 5 - pendingImageFiles.length;
      if (allowedCount <= 0) {
        if (imageInputRef?.current) imageInputRef.current.value = "";
        if (cameraInputRef?.current) cameraInputRef.current.value = "";
        return;
      }
      files.splice(allowedCount);
    }

    const newItems = files.map((file, i) => ({
      id: `${Date.now()}-${i}-${Math.random().toString(36).substr(2, 9)}`,
      url: URL.createObjectURL(file),
    }));
    setPendingImageFiles((prev) => [...prev, ...files]);
    setPendingImageUrls((prev) => [...prev, ...newItems]);

    if (imageInputRef?.current) imageInputRef.current.value = "";
    if (cameraInputRef?.current) cameraInputRef.current.value = "";
  };

  const handleCancelImage = (index) => {
    setPendingImageUrls((prev) => {
      const next = [...prev];
      if (next[index]?.url?.startsWith("blob:"))
        URL.revokeObjectURL(next[index].url);
      next.splice(index, 1);
      return next;
    });
    setPendingImageFiles((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      return next;
    });
  };

  const handleCancelAllImages = useCallback(() => {
    pendingImageUrls.forEach((item) => {
      if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
    });
    setPendingImageFiles([]);
    setPendingImageUrls([]);
  }, [pendingImageUrls]);

  const handleCloseSlider = useCallback(() => {
    handleCancelAllImages();
    setTimeout(() => {
      inputRef?.current?.focus();
    }, 100);
  }, [handleCancelAllImages, inputRef]);

  // ── Edit init ────────────────────────────────────────────────────────────
  const handleEditInit = useCallback(
    (msgInfo) => {
      if (!user) {
        triggerAuthModal();
        return;
      }
      setEditingMessage(msgInfo);

      const imgMatch = msgInfo.text.match(/<img[^>]+src="([^">]+)"/);
      if (imgMatch) {
        setEditingImageSrc(imgMatch[1]);
        const cleanedText = msgInfo.text
          .replace(/<p><img[^>]+><\/p>/g, "")
          .replace(/<img[^>]+>/g, "")
          .trim();
        setMessageText(stripHtml(cleanedText));
      } else {
        setEditingImageSrc(null);
        setMessageText(stripHtml(msgInfo.text));
      }
      setReplyingTo(null);
    },
    [user, triggerAuthModal]
  );

  // ── Send ─────────────────────────────────────────────────────────────────
  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!user) { triggerAuthModal(); return; }
    if (uploadingImage) return;

    const trimmed = messageText.trim();
    const hasMedia = pendingImageFiles.length > 0;
    if (!trimmed && !hasMedia) return;

    if (setTypingStatus) setTypingStatus(false);

    // ── EDIT MODE ──────────────────────────────────────────────────────────
    if (editingMessage) {
      try {
        let body = trimmed;
        if (editingImageSrc) {
          const tag = `<p><img src="${editingImageSrc}" alt="img" /></p>`;
          body = trimmed ? `${trimmed}\n${tag}` : tag;
        }
        try {
          await databases.updateDocument(DB, CHAT, editingMessage.id, {
            message: body,
            edited: true,
          });
        } catch (updateErr) {
          if (
            updateErr.message?.includes("Unknown attribute") ||
            updateErr.message?.includes("structure")
          ) {
            try {
              await databases.updateDocument(DB, CHAT, editingMessage.id, {
                message: body,
                is_edited: true,
              });
            } catch {
              await databases.updateDocument(DB, CHAT, editingMessage.id, {
                message: body,
              });
            }
          } else {
            throw updateErr;
          }
        }
        const draft = (() => {
          try { return localStorage.getItem(DRAFT_KEY) || ""; } catch { return ""; }
        })();
        setMessageText(draft);
        setEditingMessage(null);
        setEditingImageSrc(null);
        if (showSuccess) showSuccess("Message updated.");
      } catch (err) {
        if (showError) showError("Failed to edit: " + err.message);
      }
      return;
    }

    // ── MEDIA SEND ─────────────────────────────────────────────────────────
    let uploadedPublicIds = [];
    setUploadingImage(true);

    // Optimistic scroll to bottom
    setTimeout(() => {
      if (scrollContainerRef?.current) {
        programmaticScrollRef.current = true;
        scrollContainerRef.current.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
        setTimeout(() => { programmaticScrollRef.current = false; }, 800);
      }
    }, 50);

    try {
      if (hasMedia) {
        const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
        if (!workerUrl) throw new Error("Image upload not configured.");

        // ── Step 1: compress all files (each in its own canvas — no shared state)
        // Sequential here intentionally: parallel canvas.toBlob calls on low-end
        // devices can cause OOM / incomplete encodes. Compression is CPU-bound and
        // fast (~50–200ms/image after the fix), so sequential is fine.
        const compressedFiles = [];
        for (const file of pendingImageFiles) {
          const compressed = await compressImage(file);
          compressedFiles.push(compressed);
        }

        // ── Step 2: upload all compressed files in parallel
        const uploadedUrls = await Promise.all(
          compressedFiles.map(async (file) => {
            const fd = new FormData();
            fd.append("file", file);
            const res = await fetch(workerUrl, { method: "POST", body: fd });
            if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
            const data = await res.json();
            if (!data.secure_url) throw new Error("Missing secure_url in upload response");
            const pid = data.public_id || getPublicIdFromUrl(data.secure_url);
            if (pid) uploadedPublicIds.push(pid);
            const width = data.width || 0;
            const height = data.height || 0;
            return `${data.secure_url}?w=${width}&h=${height}`;
          })
        );

        // Clear UI immediately (slider closes before Appwrite write)
        pendingImageUrls.forEach((item) => {
          if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
        });
        setPendingImageFiles([]);
        setPendingImageUrls([]);
        try { localStorage.removeItem(DRAFT_KEY); } catch { }
        setMessageText("");
        setReplyingTo(null);

        // ── Step 3: build compact [MEDIA] payload (keeps message field short)
        const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
        const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
        const shortUrls = uploadedUrls.map((url) =>
          cloudName && url.startsWith(prefix)
            ? url.replace(prefix, "CLD:")
            : url
        );
        const body = `[MEDIA]${shortUrls.join(",")}`;

        // Snapshot replyingTo before the async createDocument
        const replySnapshot = replyingTo;

        const chatDoc = await databases.createDocument(DB, CHAT, ID.unique(), {
          user_id: user.$id,
          username: profile?.username || user.name,
          avatar_url: profile?.avatar_url || "",
          message: body,
          created_at: new Date().toISOString(),
          ...(replySnapshot && {
            reply_to_id: replySnapshot.id,
            reply_to_user: replySnapshot.username,
            reply_to_msg: stripHtml(replySnapshot.text),
            ...((() => {
              const imgs = getImagesFromMessage(replySnapshot.text);
              return imgs.length > 0 ? { reply_to_img: imgs[0] } : {};
            })()),
          }),
        });

        // Inject into local state with sending:true
        if (setMessages) {
          setMessages((prev) => {
            if (prev.some((m) => m.$id === chatDoc.$id)) return prev;
            return sortMessages([...prev, { ...chatDoc, sending: true }]);
          });
        }

        // Remove sending flag after short delay
        setTimeout(() => {
          setMessages((prev) =>
            prev.map((m) =>
              m.$id === chatDoc.$id ? { ...m, sending: false } : m
            )
          );
        }, 600);

        // Reply notification (fire-and-forget)
        if (replySnapshot?.username) {
          (async () => {
            try {
              const resolved = await getUserIdByUsername(
                replySnapshot.username.toLowerCase()
              );
              if (resolved && resolved.userId !== user.$id) {
                await createNotification({
                  recipientId: resolved.userId,
                  type: "reply",
                  actorId: user.$id,
                  actorName: profile?.username || user.name,
                  actorAvatar: profile?.avatar_url || null,
                  actorUsername: profile?.username || null,
                  message: `replied to your message in the chatroom`,
                  replyContent: "Photo",
                  threadId: "chat",
                });
              }
            } catch (err) {
              console.warn("[Chatroom] Reply notification failed:", err.message);
            }
          })();
        }

        return; // done — skip text-send path
      }

      // ── TEXT SEND ──────────────────────────────────────────────────────────
      pendingImageUrls.forEach((item) => {
        if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
      });
      setPendingImageFiles([]);
      setPendingImageUrls([]);
      try { localStorage.removeItem(DRAFT_KEY); } catch { }
      setMessageText("");

      // Snapshot before async createDocument
      const replySnapshot = replyingTo;
      setReplyingTo(null);

      const chatDoc = await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: trimmed,
        created_at: new Date().toISOString(),
        ...(replySnapshot && {
          reply_to_id: replySnapshot.id,
          reply_to_user: replySnapshot.username,
          reply_to_msg: stripHtml(replySnapshot.text),
          ...((() => {
            const imgs = getImagesFromMessage(replySnapshot.text);
            return imgs.length > 0 ? { reply_to_img: imgs[0] } : {};
          })()),
        }),
      });

      if (setMessages) {
        setMessages((prev) => {
          if (prev.some((m) => m.$id === chatDoc.$id)) return prev;
          return sortMessages([...prev, { ...chatDoc, sending: true }]);
        });
      }

      setTimeout(() => {
        setMessages((prev) =>
          prev.map((m) =>
            m.$id === chatDoc.$id ? { ...m, sending: false } : m
          )
        );
      }, 600);

      // Notifications: reply + mentions (fire-and-forget)
      (async () => {
        try {
          const notifiedUserIds = new Set([user.$id]);

          if (replySnapshot?.username) {
            try {
              const resolved = await getUserIdByUsername(
                replySnapshot.username.toLowerCase()
              );
              if (resolved && !notifiedUserIds.has(resolved.userId)) {
                notifiedUserIds.add(resolved.userId);
                await createNotification({
                  recipientId: resolved.userId,
                  type: "reply",
                  actorId: user.$id,
                  actorName: profile?.username || user.name,
                  actorAvatar: profile?.avatar_url || null,
                  actorUsername: profile?.username || null,
                  message: `replied to your message in the chatroom`,
                  replyContent: trimmed,
                  threadId: "chat",
                });
              }
            } catch (rErr) {
              console.warn("[Chatroom] Reply notification failed:", rErr.message);
            }
          }

          const mentionRegex = /@([a-zA-Z0-9_]{3,15})/g;
          const mentionedUsernames = [
            ...new Set(
              [...trimmed.matchAll(mentionRegex)].map((m) => m[1].toLowerCase())
            ),
          ];
          if (mentionedUsernames.length > 0) {
            await Promise.all(
              mentionedUsernames.map(async (uname) => {
                try {
                  const resolved = await getUserIdByUsername(uname);
                  if (resolved && !notifiedUserIds.has(resolved.userId)) {
                    notifiedUserIds.add(resolved.userId);
                    await createNotification({
                      recipientId: resolved.userId,
                      type: "mention",
                      actorId: user.$id,
                      actorName: profile?.username || user.name,
                      actorAvatar: profile?.avatar_url || null,
                      actorUsername: profile?.username || null,
                      message: `mentioned you in the chatroom`,
                      replyContent: trimmed,
                      threadId: "chat",
                    });
                  }
                } catch (mErr) {
                  console.warn(
                    `[Chatroom] Mention fail for @${uname}:`,
                    mErr.message
                  );
                }
              })
            );
          }
        } catch (notifErr) {
          console.warn(
            "[Chatroom] Background notifications failed:",
            notifErr.message
          );
        }
      })();
    } catch (err) {
      if (showError) showError("Could not send: " + err.message);
      // Clean up any successfully uploaded files on failure
      for (const pid of uploadedPublicIds) {
        await deleteFromCloudinary(pid).catch(() => { });
      }
    } finally {
      setUploadingImage(false);
    }
  };

  // ── GIF send ─────────────────────────────────────────────────────────────
  const handlePostGif = async (gifUrl) => {
    if (!user) { triggerAuthModal(); return; }
    if (setTypingStatus) setTypingStatus(false);

    saveRecentGif(gifUrl);

    try {
      const replySnapshot = replyingTo;
      const gifDoc = await databases.createDocument(DB, CHAT, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        avatar_url: profile?.avatar_url || "",
        message: `<p><img src="${gifUrl}" alt="gif" /></p>`,
        created_at: new Date().toISOString(),
        ...(replySnapshot && {
          reply_to_id: replySnapshot.id,
          reply_to_user: replySnapshot.username,
          reply_to_msg: stripHtml(replySnapshot.text),
          ...((() => {
            const imgs = getImagesFromMessage(replySnapshot.text);
            return imgs.length > 0 ? { reply_to_img: imgs[0] } : {};
          })()),
        }),
      });

      if (setMessages) {
        setMessages((prev) => {
          if (prev.some((m) => m.$id === gifDoc.$id)) return prev;
          return sortMessages([...prev, gifDoc]);
        });
      }

      // Reply notification for GIF (fire-and-forget)
      if (replySnapshot?.username) {
        (async () => {
          try {
            const resolved = await getUserIdByUsername(
              replySnapshot.username.toLowerCase()
            );
            if (resolved && resolved.userId !== user.$id) {
              await createNotification({
                recipientId: resolved.userId,
                type: "reply",
                actorId: user.$id,
                actorName: profile?.username || user.name,
                actorAvatar: profile?.avatar_url || null,
                actorUsername: profile?.username || null,
                message: `replied to your message in the chatroom with a GIF`,
                replyContent: "GIF message",
                threadId: "chat",
              });
            }
          } catch (rErr) {
            console.warn("[Chatroom] Reply GIF notification failed:", rErr.message);
          }
        })();
      }

      if (setShowGiphy) setShowGiphy(false);
      setReplyingTo(null);
    } catch (err) {
      if (showError) showError("Could not send GIF: " + err.message);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDeleteMessage = useCallback(
    async (id) => {
      // Optimistic local removal
      if (setMessages) setMessages((prev) => prev.filter((m) => m.$id !== id));

      try {
        const m = messagesRef?.current?.find((item) => item.$id === id);
        if (m) {
          // Delete from Cloudinary for both [MEDIA] and legacy <img> formats
          const urls = getImagesFromMessage(m.message);
          for (const url of urls) {
            const pid = getPublicIdFromUrl(url);
            if (pid) await deleteFromCloudinary(pid).catch(() => { });
          }
        }

        await databases.deleteDocument(DB, CHAT, id);

        // Clean up reactions
        if (reactionsEnabled?.current) {
          const list = reactionsMap[id] || [];
          for (const react of list) {
            await tryAppwrite(() =>
              databases.deleteDocument(DB, "chatroom_reactions", react.$id)
            );
          }
        }

        // Clean up seen statuses
        if (seenEnabled?.current && seenMap[id]) {
          try {
            const list = await tryAppwrite(() =>
              databases.listDocuments(DB, SEEN, [
                Query.equal("message_id", id),
                Query.limit(100),
              ])
            );
            if (list) {
              for (const doc of list.documents) {
                await tryAppwrite(() =>
                  databases.deleteDocument(DB, SEEN, doc.$id)
                );
              }
            }
          } catch { }
        }

        if (showSuccess) showSuccess("Message deleted.");
      } catch (err) {
        // Restore from server on failure
        const res = await databases.listDocuments(DB, CHAT, [
          Query.orderDesc("created_at"),
          Query.limit(40),
        ]);
        if (setMessages) setMessages(sortMessages(res.documents));
        if (showError) showError("Failed to delete: " + err.message);
      }
    },
    [
      reactionsMap,
      seenMap,
      reactionsEnabled,
      seenEnabled,
      messagesRef,
      setMessages,
      showSuccess,
      showError,
    ]
  );

  return {
    messageText,
    setMessageText,
    replyingTo,
    setReplyingTo,
    editingMessage,
    setEditingMessage,
    editingImageSrc,
    setEditingImageSrc,
    pendingImageFiles,
    setPendingImageFiles,
    pendingImageUrls,
    setPendingImageUrls,
    uploadingImage,
    setUploadingImage,
    handleSendMessage,
    handlePostGif,
    handleDeleteMessage,
    handleImageSelect,
    handleCancelImage,
    handleCancelAllImages,
    handleCloseSlider,
    handleEditInit,
    displayMessages,
    pendingImageUrlsRef,
  };
}