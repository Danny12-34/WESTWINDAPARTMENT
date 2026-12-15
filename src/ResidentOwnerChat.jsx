import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "/api";

function ResidentOwnerChat({ user, residents = [] }) {
  const isOwner = user.role === "owner";
  const [selectedResidentId, setSelectedResidentId] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesContainerRef = useRef(null);
  const shouldScrollToBottomRef = useRef(true);
  const residentId = isOwner ? selectedResidentId : String(user.user_id);

  useEffect(() => {
    if (!isOwner) return;
    if (!residents.length) {
      setSelectedResidentId("");
    } else if (!residents.some((resident) => String(resident.user_id) === selectedResidentId)) {
      setSelectedResidentId(String(residents[0].user_id));
    }
  }, [isOwner, residents, selectedResidentId]);

  useEffect(() => {
    if (!residentId) {
      setMessages([]);
      setLoading(false);
      return undefined;
    }

    let active = true;
    shouldScrollToBottomRef.current = true;
    async function loadMessages(showLoading) {
      if (showLoading && active) setLoading(true);
      try {
        const response = await fetch(`${API_URL}/resident-messages/${residentId}`, {
          credentials: "include",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load this conversation.");
        if (active) {
          setMessages((current) => {
            const unchanged = current.length === data.length &&
              current.every((message, index) =>
                String(message.message_id) === String(data[index].message_id),
              );
            return unchanged ? current : data;
          });
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not connect to the server.");
      } finally {
        if (showLoading && active) setLoading(false);
      }
    }

    loadMessages(true);
    const refresh = window.setInterval(() => loadMessages(false), 5000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [residentId]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !messages.length) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (shouldScrollToBottomRef.current || distanceFromBottom < 64) {
      container.scrollTop = container.scrollHeight;
    }
    shouldScrollToBottomRef.current = false;
  }, [messages]);

  async function sendMessage(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !residentId) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/resident-messages/${residentId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send your message.");
      shouldScrollToBottomRef.current = true;
      setMessages((current) => [...current, data]);
      setDraft("");
    } catch (sendError) {
      setError(sendError.message || "Could not connect to the server.");
    } finally {
      setSending(false);
    }
  }

  const selectedResident = residents.find(
    (resident) => String(resident.user_id) === selectedResidentId,
  );

  return (
    <section className="resident-chat-panel" id={isOwner ? "resident-chat" : "owner-chat"}>
      <div className="resident-chat-heading">
        <span className="resident-section-icon resident-chat-icon"><MessageCircle size={17} /></span>
        <div>
          <h2>{isOwner ? "Resident chats" : "Chat with the owner"}</h2>
          <p>Private messages between the resident and property owner. Messages refresh automatically.</p>
        </div>
      </div>

      {isOwner && (
        <label className="resident-chat-recipient">
          <span>Resident</span>
          <select
            value={selectedResidentId}
            onChange={(event) => setSelectedResidentId(event.target.value)}
            disabled={!residents.length}
          >
            {residents.length ? residents.map((resident) => (
              <option key={resident.user_id} value={resident.user_id}>
                {resident.full_name} — {resident.email}
              </option>
            )) : <option value="">No resident accounts</option>}
          </select>
        </label>
      )}

      {!residentId ? (
        <div className="resident-chat-empty">Create a resident account before starting a chat.</div>
      ) : (
        <>
          {isOwner && selectedResident && (
            <div className="resident-chat-selected">
              Conversation with <strong>{selectedResident.full_name}</strong> · {selectedResident.email}
            </div>
          )}
          {error && <div className="alert error-alert resident-chat-error" role="alert">{error}</div>}
          <div
            className="resident-chat-messages"
            ref={messagesContainerRef}
            role="log"
            aria-live="polite"
            aria-label="Conversation messages"
          >
            {loading ? (
              <div className="resident-chat-empty">Loading conversation...</div>
            ) : messages.length ? messages.map((message) => {
              const isOwnMessage = String(message.sender_user_id) === String(user.user_id);
              return (
                <article className={`resident-chat-message${isOwnMessage ? " is-own-message" : ""}`} key={message.message_id}>
                  <div className="resident-chat-message-meta">
                    <strong>{isOwnMessage ? "You" : message.sender_name}</strong>
                    <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>
                  </div>
                  <p>{message.message_body}</p>
                </article>
              );
            }) : (
              <div className="resident-chat-empty">
                No messages yet. Send a message to start the conversation.
              </div>
            )}
          </div>
          <form className="resident-chat-compose" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor={`resident-chat-${residentId}`}>Write a message</label>
            <textarea
              id={`resident-chat-${residentId}`}
              rows={2}
              maxLength={5000}
              required
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message..."
            />
            <button type="submit" className="primary-button" disabled={sending || !draft.trim()}>
              <Send size={15} /> {sending ? "Sending..." : "Send"}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export default ResidentOwnerChat;
