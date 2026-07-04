"use client";

import React, { useState, useEffect, useRef } from "react";

export default function Home() {
  const [tutor, setTutor] = useState("hitesh");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const chatViewportRef = useRef(null);

  // Auto-scroll to bottom of viewport when messages change or loading state toggles
  useEffect(() => {
    if (chatViewportRef.current) {
      chatViewportRef.current.scrollTop = chatViewportRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Handle tutor changes
  const handleTutorChange = (newTutor) => {
    setTutor(newTutor);
    setMessages([]); // Clear chat history since tutor styles and contexts differ
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = { role: "user", content: input.trim() };
    const updatedMessages = [...messages, userMessage];
    
    // Optimistically update messages with user query
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tutor,
          messages: updatedMessages, // Send previous message history + new message
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to get reply from tutor.");
      }

      const data = await response.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      console.error(err);
      setError(err.message || "An unexpected error occurred. Is Ollama running?");
    } finally {
      setIsLoading(false);
    }
  };

  const getTutorDetails = () => {
    if (tutor === "piyush") {
      return {
        name: "Piyush Garg",
        tagline: "System Design & Security Specialist",
        avatarText: "PG",
        suggestions: [
          "Explain Webhooks and payment integration.",
          "What is database replication & eventual consistency?",
          "How can Vercel apps be secured?"
        ]
      };
    }
    return {
      name: "Hitesh Choudhary",
      tagline: "Practical Dev Mentor & Educator",
      avatarText: "HC",
      suggestions: [
        "What is your approach to teaching programming?",
        "Explain Git workflow in Hinglish.",
        "How do clients think in the real world?"
      ]
    };
  };

  const tutorDetails = getTutorDetails();

  return (
    <main className={`app-container theme-${tutor}`}>
      {/* Header Panel */}
      <header className="app-header">
        <div className="tutor-info">
          <div className="avatar-container">
            <div className="avatar-inner">
              {tutorDetails.avatarText}
            </div>
          </div>
          <div className="tutor-meta">
            <h1>{tutorDetails.name}</h1>
            <p>{tutorDetails.tagline}</p>
          </div>
        </div>

        <div className="select-wrapper">
          <select
            className="tutor-select"
            value={tutor}
            onChange={(e) => handleTutorChange(e.target.value)}
            disabled={isLoading}
          >
            <option value="hitesh">Hitesh Choudhary</option>
            <option value="piyush">Piyush Garg</option>
          </select>
        </div>
      </header>

      {/* Main Chat Viewport */}
      <div className="chat-viewport" ref={chatViewportRef}>
        {messages.length === 0 ? (
          <div className="empty-state">
            <span className="empty-logo">
              {tutor === "hitesh" ? "💻" : "🛡️"}
            </span>
            <h2>Talk with {tutorDetails.name}</h2>
            <p>Ask programming, system design, or engineering questions. I will reply in my natural style!</p>
            <div className="tutor-badge-group">
              {tutorDetails.suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  className="tutor-badge"
                  style={{ cursor: "pointer" }}
                  onClick={() => setInput(suggestion)}
                >
                  "{suggestion}"
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={`message-row ${msg.role}`}>
              <div className="message-bubble">
                {msg.content}
              </div>
            </div>
          ))
        )}

        {/* Loading / Typing Indicator */}
        {isLoading && (
          <div className="message-row assistant">
            <div className="typing-row">
              <span className="dot"></span>
              <span className="dot"></span>
              <span className="dot"></span>
            </div>
          </div>
        )}

        {/* Error Notification */}
        {error && (
          <div style={{
            background: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            color: "#f87171",
            padding: "0.85rem 1.1rem",
            borderRadius: "12px",
            fontSize: "0.85rem",
            margin: "0.5rem 0",
            textAlign: "center"
          }}>
            ⚠️ {error}
          </div>
        )}
      </div>

      {/* Bottom Input Area */}
      <footer className="app-footer">
        <form onSubmit={handleSubmit}>
          <div className="input-container">
            <input
              type="text"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${tutorDetails.name}...`}
              disabled={isLoading}
              autoFocus
            />
            <button
              type="submit"
              className="send-button"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
            >
              <svg viewBox="0 0 24 24">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>
        </form>
      </footer>
    </main>
  );
}
