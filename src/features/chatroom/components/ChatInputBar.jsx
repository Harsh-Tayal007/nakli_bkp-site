import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  CornerUpLeft,
  Camera,
  Send,
  ImageIcon,
  ArrowDown,
  ChevronLeft,
} from "lucide-react";
import { GiphyPicker } from "./GiphyPicker";
import { MediaPickerSlider } from "./MediaPickerSlider";
import { stripHtml } from "../helpers";

const DRAFT_KEY = "nakli_bkp_chat_draft";

export function ChatInputBar({
  messageText,
  editingMessage,
  replyingTo,
  pendingImageUrls,
  editingImageSrc,
  uploadingImage,
  showGiphy,
  isMobile,
  showScrollBottom,
  newMessagesCount,
  latestNewMessage,
  mentionSuggestions,
  mentionIndex,
  showMentions,
  handleInputChange,
  handleInputKeyDown,
  handleSendMessage,
  handleSelectMention,
  setReplyingTo,
  setEditingMessage,
  setShowGiphy,
  scrollToBottom,
  imageInputRef,
  cameraInputRef,
  triggerAuthModal,
  user,
  // Added for refactoring support
  handleCancelImage,
  handleCloseSlider,
  inputRef,
  textareaRef,
  giphySearch,
  setGiphySearch,
  giphyGifs,
  setGiphyGifs,
  loadingGiphy,
  setLoadingGiphy,
  giphyError,
  setGiphyError,
  activeGiphyCategory,
  setActiveGiphyCategory,
  handlePostGif,
  giphyContainerRef,
  setEditingImageSrc,
  setMessageText,
  handleImageSelect,
}) {
  return (
    <div className="chat-input-bar border-t-0 bg-transparent px-4 py-2 space-y-2 relative">
      {/* Mentions Dropdown */}
      <AnimatePresence>
        {showMentions && mentionSuggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            className="absolute bottom-full left-4 right-4 mb-2 bg-[#18181b]/95 border border-white/[0.08] backdrop-blur-xl rounded-2xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.6)] z-[110] p-1.5 space-y-0.5"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white/30 border-b border-white/[0.04]">
              Mention User
            </div>
            <div className="max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
              {mentionSuggestions.map((s, idx) => (
                <button
                  key={s.$id}
                  type="button"
                  onClick={() => handleSelectMention(s.username)}
                  className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-left transition-all duration-150
                    ${
                      mentionIndex === idx
                        ? "bg-white/[0.08] text-white"
                        : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`}
                >
                  <div className="w-6 h-6 rounded-full overflow-hidden border border-white/[0.08] shrink-0 bg-white/5 flex items-center justify-center font-bold text-[9px]">
                    {s.avatar_url ? (
                      <img src={s.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-primary">{s.username?.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-semibold block truncate">@{s.username}</span>
                  </div>
                  {s.role && s.role !== "user" && (
                    <span className="text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary shrink-0">
                      {s.role}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reply bar */}
      <AnimatePresence>
        {replyingTo && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="flex items-center justify-between bg-[#1c1c1e] border border-white/[0.06] px-3 py-1.5 rounded-xl mb-1.5 shadow-md"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CornerUpLeft className="h-3 w-3 text-primary shrink-0" />
              <div className="truncate">
                <span className="text-[10px] font-semibold text-white/70">
                  @{replyingTo.username}
                </span>
                <p className="text-[9px] text-white/35 italic truncate max-w-[280px]">
                  {stripHtml(replyingTo.text)}
                </p>
              </div>
            </div>
            <button
              onClick={() => setReplyingTo(null)}
              className="text-white/25 hover:text-white/60 transition-colors ml-2 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Editing bar - Instagram-Style Strip */}
      <AnimatePresence>
        {editingMessage && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="flex items-center justify-between bg-[#1c1c1e] border border-white/[0.06] px-3 py-1.5 rounded-xl mb-1.5 shadow-md select-none"
          >
            <span className="text-xs font-semibold text-zinc-300">Editing message</span>
            <button
              type="button"
              onClick={() => {
                setEditingMessage(null);
                if (setEditingImageSrc) setEditingImageSrc(null);
                const draft = (() => {
                  try {
                    return localStorage.getItem(DRAFT_KEY) || "";
                  } catch {
                    return "";
                  }
                })();
                if (setMessageText) setMessageText(draft);
              }}
              className="text-zinc-500 hover:text-zinc-300 transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image preview */}
      <AnimatePresence>
        {editingImageSrc && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative inline-block rounded-xl overflow-hidden border border-white/10 max-w-[140px] mb-1.5"
          >
            <img src={editingImageSrc} alt="Preview" className="w-full h-auto max-h-24 object-cover" />
            <button
              type="button"
              onClick={() => {
                if (setEditingImageSrc) setEditingImageSrc(null);
              }}
              className="absolute top-1 right-1 p-0.5 bg-black/70 rounded-full text-white hover:bg-black/90 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input row - Instagram-Style Capsule layout */}
      <form onSubmit={(e) => e.preventDefault()} autoComplete="off" action="javascript:void(0);">
        <div className="flex items-center w-full">
          {/* Center/Right: Capsule Container */}
          <div className="flex-1 flex items-center gap-2 bg-[#1c1c1e] border border-white/[0.07] rounded-3xl pl-1.5 md:pl-3.5 pr-3.5 py-1.5 transition-all min-w-0">
            {/* Left: Camera Button */}
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  triggerAuthModal();
                } else {
                  cameraInputRef?.current?.click();
                }
              }}
              disabled={uploadingImage}
              className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#EC4899] hover:brightness-110 flex md:hidden items-center justify-center text-white transition-all active:scale-95 shrink-0 shadow-md shadow-rose-500/10 mr-0.5"
              title="Camera"
            >
              <Camera className="h-4.5 w-4.5" />
            </button>
            <textarea
              ref={(el) => {
                if (inputRef) inputRef.current = el;
                if (textareaRef) textareaRef.current = el;
              }}
              rows={1}
              name="chat-msg"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck="true"
              data-1password-ignore="true"
              data-lpignore="true"
              data-bitwarden-ignore="true"
              value={messageText}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              onFocus={(e) => {
                if (!user) {
                  e.target.blur();
                  triggerAuthModal();
                }
              }}
              placeholder={editingMessage ? "Edit message…" : "Message…"}
              maxLength={450}
              className="flex-1 bg-transparent border-none outline-none text-white placeholder:text-white/25 min-w-0 resize-none max-h-32 text-xs sm:text-sm py-1 font-sans leading-relaxed"
              style={{ height: "auto" }}
            />

            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              multiple
              onChange={(e) => {
                e.stopPropagation();
                handleImageSelect(e);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              multiple
              onChange={(e) => {
                e.stopPropagation();
                handleImageSelect(e);
              }}
            />

            {/* Icons Area */}
            <div className="flex items-center gap-1 shrink-0">
              <AnimatePresence mode="wait">
                {!messageText.trim() ? (
                  <motion.div
                    key="media-options"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.15 }}
                    className="flex items-center gap-1"
                  >
                    {/* Media Attachment */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          triggerAuthModal();
                        } else {
                          imageInputRef?.current?.click();
                        }
                      }}
                      disabled={uploadingImage}
                      className="no-active-glow w-9 h-9 rounded-full text-white/40 hover:text-white flex items-center justify-center transition-all shrink-0"
                      title="Attach image"
                    >
                      {uploadingImage ? (
                        <svg className="w-4 h-4 animate-spin text-white/40" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" strokeOpacity="0.25"/>
                          <path d="M12 3 A9 9 0 0 1 21 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
                        </svg>
                      ) : (
                        <ImageIcon className="h-4.5 w-4.5" />
                      )}
                    </button>

                    {/* GIF Picker */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          triggerAuthModal();
                        } else {
                          setShowGiphy(!showGiphy);
                        }
                      }}
                      className={`no-active-glow w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-extrabold tracking-wider transition-all shrink-0 ${
                        showGiphy ? "text-primary bg-primary/10" : "text-white/40 hover:text-white"
                      }`}
                      title="Search GIFs"
                    >
                      GIF
                    </button>
                  </motion.div>
                ) : (
                  /* Send Button */
                  <motion.button
                    key="send-btn"
                    type="button"
                    onClick={handleSendMessage}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                    className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#EC4899] hover:brightness-110 flex items-center justify-center text-white transition-all active:scale-95 shrink-0 shadow-md shadow-rose-500/10"
                  >
                    <Send className="h-4 w-4 text-white" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </form>

      {/* Floating Scroll to Bottom Arrow Button - Instagram style */}
      <AnimatePresence>
        {showScrollBottom && (
          <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-30">
            {newMessagesCount > 0 && latestNewMessage ? (
              <motion.button
                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 10 }}
                transition={{ duration: 0.2 }}
                onClick={scrollToBottom}
                className="flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-[#1c1c1e]/95 border border-primary/35 backdrop-blur-md text-white hover:border-primary/50 shadow-[0_8px_32px_rgba(0,0,0,0.6)] transition-all active:scale-95 cursor-pointer shrink-0"
                title="Scroll to bottom"
              >
                <div className="w-6 h-6 rounded-full overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                  {latestNewMessage.avatar_url ? (
                    <img
                      src={latestNewMessage.avatar_url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-primary">
                      {latestNewMessage.username?.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] font-bold text-white/90 truncate max-w-[90px]">
                    @{latestNewMessage.username}
                  </span>
                  <span className="flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-primary text-[9px] font-extrabold text-primary-foreground shadow-[0_0_8px_rgba(220,38,38,0.4)]">
                    {newMessagesCount}
                  </span>
                </div>
                <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0 animate-bounce" />
              </motion.button>
            ) : (
              <motion.button
                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 10 }}
                transition={{ duration: 0.2 }}
                onClick={scrollToBottom}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1c1c1e]/90 border border-white/[0.08] backdrop-blur-md text-white hover:text-primary hover:border-primary/30 shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-all active:scale-95 cursor-pointer"
                title="Scroll to bottom"
              >
                <ArrowDown className="h-5 w-5" />
              </motion.button>
            )}
          </div>
        )}
      </AnimatePresence>

      {/* GIPHY Picker Subcomponent */}
      <AnimatePresence>
        {showGiphy && (
          <GiphyPicker
            show={showGiphy}
            isMobile={isMobile}
            giphySearch={giphySearch}
            setGiphySearch={setGiphySearch}
            giphyGifs={giphyGifs}
            setGiphyGifs={setGiphyGifs}
            loadingGiphy={loadingGiphy}
            setLoadingGiphy={setLoadingGiphy}
            giphyError={giphyError}
            setGiphyError={setGiphyError}
            activeGiphyCategory={activeGiphyCategory}
            setActiveGiphyCategory={setActiveGiphyCategory}
            onPostGif={handlePostGif}
            onClose={() => setShowGiphy(false)}
            giphyContainerRef={giphyContainerRef}
          />
        )}
      </AnimatePresence>

      {/* Media Picker Slider Subcomponent */}
      <AnimatePresence>
        {pendingImageUrls.length > 0 && (
          <MediaPickerSlider
            key="media-picker-slider"
            pendingImageUrls={pendingImageUrls}
            onCancelOne={handleCancelImage}
            onClose={handleCloseSlider}
            onAddMore={() => imageInputRef?.current?.click()}
            onSend={handleSendMessage}
            uploadingImage={uploadingImage}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
