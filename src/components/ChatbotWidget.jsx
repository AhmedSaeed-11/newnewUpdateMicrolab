import { useState } from "react";

const CHATBOT_URL = "https://pkton-uni.hf.space";

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`chatbot-widget ${isOpen ? "chatbot-widget--open" : ""}`}>
      {isOpen ? (
        <div className="chatbot-widget__panel" role="dialog" aria-label="AI chatbot">
          <div className="chatbot-widget__header">
            <div>
              <strong>AI Assistant</strong>
              <span>Ask me anything about the course</span>
            </div>
            <button
              type="button"
              className="chatbot-widget__close"
              onClick={() => setIsOpen(false)}
              aria-label="Close chatbot"
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>

          <iframe
            className="chatbot-widget__iframe"
            src={CHATBOT_URL}
            title="AI course chatbot"
            frameBorder="0"
            allow="clipboard-write; microphone"
          />
        </div>
      ) : null}

      <button
        type="button"
        className="chatbot-widget__button"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close chatbot" : "Open chatbot"}
      >
        <i className={`bi ${isOpen ? "bi-x-lg" : "bi-chat-dots-fill"}`} />
        <span>{isOpen ? "Close" : "Chat Bot"}</span>
      </button>
    </div>
  );
}
